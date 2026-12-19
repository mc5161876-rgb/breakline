import * as T from './three.js'
import { canvas, texture, seeded } from './land-surface.js'

// The apparition is painted directly into the sealed observation windows.
// Bony ridges, hollows and tendons are lit using a profile of the skull.
const sides = [-1, 1]
const tau = Math.PI * 2
function portrait() {
  const random = seeded(7845),
    c = canvas(1024, 640)
  function path(d, fill, stroke, width = 1) {
    const p = new Path2D(d)
    if (fill) {
      c.fillStyle = fill
      c.fill(p)
    }
    if (stroke) {
      c.strokeStyle = stroke
      c.lineWidth = width
      c.stroke(p)
    }
  }
  function spot(x, y, w, h, inside, edge = '#08121000', angle = 0) {
    c.save()
    c.translate(x, y)
    c.rotate(angle)
    c.scale(w, h)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
    g.addColorStop(0, inside)
    g.addColorStop(1, edge)
    c.fillStyle = g
    c.fillRect(-1, -1, 2, 2)
    c.restore()
  }
  function dots(n, px, py, w, h, r, color) {
    c.fillStyle = color
    for (let i = 0; i < n; i++) {
      const v = random() * r
      c.fillRect(px + w * random(), py + h * random(), v, v * random() * 1.6)
    }
  }
  c.fillStyle = '#030708'
  c.fillRect(0, 0, 1024, 640)
  c.translate(512, 0)
  // Light leaking around the silhouette from a failing fluorescent tube.
  for (const s of sides) {
    spot(s * 348, 339, 222, 478, '#618783')
    spot(s * 422, 175, 191, 344, '#6c858288')
    for (let i = 0; i < 15; i++) {
      const a = 192 + random() * 303
      path('M' + s * a + ' 0l' + s * random() * 64 + ' 640', null, '#0c141428', random() * 15)
    }
  }
  path('M-370 640Q-300 513 -170 498L-104 436L89 442Q136 482 192 485Q362 489 393 640Z', '#101615')
  for (const s of sides) {
    c.save()
    c.scale(s, 1)
    spot(196, 514, 208, 52, '#8e8777a8', undefined, 0.34)
    for (let j = 0; j < 12; j++)
      path(
        'M' + (132 + j * 3) + ' 489Q109 497 ' + (63 + j * 5) + ' 631',
        null,
        '#77847a39',
        1 + random() * 5,
      )
    c.restore()
  }
  c.save()
  c.translate(-8, 12)
  c.rotate(-0.047)
  const skull = new Path2D(
    'M-164 226 C-186 85 -90 34 -4 32 C103 25 173 99 163 215 Q157 249 160 266 L145 289 Q149 326 117 368 C95 425 110 518 53 548 Q14 571 -44 556 C-107 540 -99 454 -119 368 L-149 324 L-161 287 L-151 264Z',
  )
  c.save()
  c.clip(skull)
  const skin = c.createLinearGradient(-164, 0, 165, 38)
  for (const [u, color] of [
    [0, '#172223'],
    [0.18, '#818477'],
    [0.38, '#aba594'],
    [0.63, '#b2b29b'],
    [0.84, '#67695d'],
    [1, '#101c1c'],
  ])
    skin.addColorStop(u, color)
  c.fillStyle = skin
  c.fillRect(-200, 0, 400, 600)
  spot(-15, 134, 152, 127, '#eef0d9')
  spot(-34, 147, 112, 72, '#aabfb5b0')
  for (const s of sides) {
    c.save()
    c.scale(s, 1)
    // A sunken temple, a twisted brow and a drawn cheek.
    spot(148, 175, 48, 105, '#132324de')
    spot(117, 362, 48, 115, '#131515', undefined, 0.42)
    spot(124, 299, 54, 27, '#c4c7ac', undefined, -0.57)
    spot(97, 383, 25, 83, '#1a1411e8', undefined, -0.12)
    spot(93, 400, 10, 85, '#dfdbc890', undefined, -0.13)
    spot(72, 237, 92, 78, '#22191e')
    spot(69, 246, 78, 56, '#080d10', undefined, -s * 0.13)
    spot(77, 250, 65, 53, '#070b0e')
    spot(72, 194, 82, 24, '#e0ddbd', undefined, -0.19)
    spot(22, 197, 12, 44, '#efeada8e', undefined, 0.32)
    spot(31, 244, 17, 65, '#251b1d90', undefined, 0.24)
    path('M20 241 Q57 212 111 223 Q126 228 129 247 Q103 283 65 272 Q36 268 20 241', '#040609')
    for (let i = 0; i < 9; i++) {
      const x = 46 + random() * 71
      path(
        'M' + x + ' 255 q-3 26 ' + (5 - random() * 22) + ' ' + (30 + random() * 97),
        null,
        '#100f11a8',
        random() * 6,
      )
    }
    // Threadlike veins crossing the temples and branching over the brow.
    for (let i = 0; i < 13; i++) {
      let x = 124 + random() * 36,
        y = 99 + random() * 77
      for (let j = 0; j < 9; j++) {
        const u = x - random() * 14,
          v = y + (random() - 0.5) * 23
        path('M' + x + ' ' + y + 'L' + u + ' ' + v, null, '#37202042', random() * 1.8)
        if (j % 3 === 0) path('M' + u + ' ' + v + 'l-4 -8', null, '#4419203a')
        x = u
        y = v
      }
    }
    for (let i = 0; i < 13; i++) {
      const y = 292 + random() * 148
      path(
        'M' + (104 + random() * 33) + ' ' + y + 'q-26 7 -45 61',
        null,
        i % 2 ? '#93847264' : '#2523266f',
        random() * 3,
      )
    }
    c.restore()
  }
  // Uneven collapsed nasal bridge, a parted jaw and broken enamel.
  spot(0, 264, 22, 72, '#eeead7')
  spot(0, 314, 61, 26, '#211816')
  spot(-3, 296, 30, 40, '#e4e5c9')
  path('M-31 316Q-11 280 -6 320L-9 325ZM11 326Q9 288 32 314Z', '#140b0b')
  spot(0, 418, 111, 205, '#1f1414')
  const lips =
    'M-68 356 Q-41 326 -9 338 Q15 324 54 341 C97 367 69 511 36 524 Q4 543 -38 531 C-78 506 -94 395 -68 356Z'
  path(lips, '#1e1012', '#4d332dc9', 6)
  for (let j = 0; j < 120; j++) {
    const x = random() * tau,
      u = Math.sin(x),
      v = Math.cos(x)
    const px = u * (65 + random() * 12),
      py = 432 + v * (94 + random() * 12)
    path(
      'M' + px + ' ' + py + 'l' + u * random() * 11 + ' ' + v * random() * 14,
      null,
      j % 2 ? '#22070988' : '#632e2583',
      random() * 5,
    )
  }
  spot(-34, 551, 86, 32, '#090d0dfa')
  spot(51, 541, 77, 61, '#0b1111e1')
  const mouth = new Path2D(
    'M-61 361Q-23 339 1 350 Q42 339 59 364 C75 380 54 505 25 514 Q-16 530 -41 501 Q-70 449 -61 361Z',
  )
  c.save()
  c.clip(mouth)
  c.fillStyle = '#040304'
  c.fillRect(-109, 318, 202, 220)
  for (const s of sides)
    for (let i = -5; i <= 5; i++) {
      const x = i * 11 + random() * 1.9,
        y = s === 1 ? 338 + i * i * 0.74 : 526 - i * i * 1.25
      const len = random() * 16 + 13 + (Math.abs(i) === 3 ? 12 : 0)
      const g = c.createLinearGradient(x, y, x, y + s * len)
      g.addColorStop(0, '#281c1b')
      g.addColorStop(0.7, '#beac8b')
      g.addColorStop(1, '#75654b')
      path(
        'M' + x + ' ' + y + 'l10 0 l-1 ' + s * (len - 4) + ' l-4 ' + s * 4 + ' l-4 ' + -s * 3 + 'Z',
        g,
      )
    }
  for (const x of [-51, -38, 47]) path('M' + x + ' 361 q-7 62 9 143', null, '#d4ccc344', 1.7)
  c.restore()
  for (let i = 0; i < 50; i++) {
    const x = random() * 120 - 60
    path(
      'M' + x + ' ' + (335 + random() * 9) + ' l' + random() * 4 + ' -' + random() * 10,
      null,
      '#291b1a80',
      1.5,
    )
  }
  dots(13300, -160, 32, 320, 501, 2.9, '#23191c40')
  // Pinpoints inside unlit sockets are deliberately not HUD-red.
  for (const s of sides) {
    const x = 72 * s,
      y = 246 + s * 2
    spot(x, y, 28, 27, '#cefbeb9e')
    spot(x, y, 11, 11, '#ffffff', '#a2fefc52')
    c.fillStyle = '#f9ffe9'
    c.beginPath()
    c.arc(x, y, 5.6, 0, tau)
    c.fill()
  }
  c.restore()
  // Stringy matted hair and broken strands stuck to the safety glass.
  for (const s of sides) {
    c.save()
    c.scale(s, 1)
    for (let j = 0; j < 275; j++) {
      const x = random() * 122,
        dx = random() * 64,
        dy = random() * 104
      path(
        'M' +
          x * 0.62 +
          ' ' +
          (58 - random() * 111) +
          ' Q' +
          (108 + dx) +
          ' ' +
          random() * 62 +
          ' ' +
          (144 + dx * 0.62) +
          ' ' +
          (178 + dy) +
          ' Q' +
          (143 + dx) +
          ' ' +
          (306 + dy) +
          ' ' +
          (110 + dx * 2) +
          ' ' +
          (300 + random() * 370),
        null,
        j % 7 ? '#061012c4' : '#41474564',
        random() * 4 + 0.3,
      )
    }
    for (let j = 0; j < 17; j++) {
      const x = 38 + random() * 108
      path(
        'M' +
          (x - 76) +
          ' 28Q' +
          (x + 37) +
          ' ' +
          random() * 188 +
          ' ' +
          (x - 31) +
          ' ' +
          (128 + random() * 170),
        null,
        '#09100fd4',
        random() * 2.8,
      )
    }
    c.restore()
  }
  c.restore()
  for (const s of sides) {
    c.save()
    c.scale(s, 1)
    c.translate(338, 350 + s * 34)
    c.rotate(0.22 * s)
    // Three segments per digit with dark knuckles and damaged nails.
    path('M-67 78Q-92 -15 -77 -56L49 -75Q96 -47 76 76L94 404L-28 390Q-8 136 -67 78', '#2c3533')
    spot(-6, 16, 82, 136, '#a3a498')
    for (const [x, y, u, v, w] of [
      [-58, 37, -167, -63, 30],
      [-53, -36, -114, -216, 25],
      [-14, -52, -41, -261, 28],
      [26, -52, 50, -243, 24],
      [53, -34, 130, -173, 20],
    ]) {
      const a =
        'M' +
        x +
        ' ' +
        y +
        'L' +
        (x * 0.45 + u * 0.55 + 6) +
        ' ' +
        (y * 0.45 + v * 0.55) +
        'L' +
        (x * 0.29 + u * 0.71) +
        ' ' +
        (y * 0.28 + v * 0.72) +
        'L' +
        u +
        ' ' +
        v
      c.lineCap = 'round'
      c.lineJoin = 'round'
      path(a, null, '#13201f', w + 5)
      for (let j = 0; j < 10; j++) {
        c.save()
        c.translate(j * 0.47, 0)
        path(
          a,
          null,
          [
            '#39413c',
            '#464f4c',
            '#545a52',
            '#59635b',
            '#636e62',
            '#747767',
            '#858978',
            '#979381',
            '#aaa18d',
            '#aaa190',
          ][j],
          w * (1 - j * 0.099),
        )
        c.restore()
      }
      spot(x, y, w * 1.5, w * 2.05, '#898b74')
      spot(x + 4, y + 4, w * 0.79, w * 1.61, '#a9a593')
      for (const amount of [0.27, 0.54, 0.72]) {
        const cx = x + (u - x) * amount,
          cy = y + (v - y) * amount
        spot(cx, cy, w, 1.22 * w, '#3f3f33b7')
        for (let j = -1; j <= 1; j++)
          path(
            'M' + (cx - w * 0.27) + ' ' + (cy + 4 * j) + 'q8 -5 ' + w * 0.64 + ' 0',
            null,
            '#151d1fb8',
            1.3,
          )
      }
      spot(u, v, w * 0.87, w * 1.3, '#2b1213')
      c.save()
      c.translate(u, v)
      c.rotate(Math.atan2(u - x, y - v))
      path('M-8 0 Q-4 -19 8 -26 L6 1 Q-1 6 -8 0', '#929184', '#271f21', 2)
      path('M-5 -1 Q-3 -17 7 -24', null, '#b8b8a8', 1.75)
      c.restore()
      for (let i = 0; i < 5; i++) {
        path(
          'M' +
            (u + random() * 12) +
            ' ' +
            v +
            'l' +
            (random() - 0.4) * 26 +
            ' ' +
            (random() * 104 + 39),
          null,
          '#4918176b',
          random() * 6,
        )
      }
      path('M' + x + ' ' + y + 'L12 111', null, '#1c202157', random() * 6)
      for (let j = 0; j < 85; j++) {
        const t = random(),
          ux = x + (u - x) * t,
          vy = y + (v - y) * t
        dots(3, ux - w * 0.4, vy, w * 0.9, 9, 2.52, random() < 0.6 ? '#1411115e' : '#c6bfa843')
      }
      spot(x, y + 12, w * 1.12, w * 1.74, '#828478')
      spot(x, y + 7, w * 1.06, w * 0.75, '#c4b79b6a')
      for (let i = 0; i < 7; i++)
        path(
          'M' +
            (x + random() * 16) +
            ' ' +
            (y + 11 + random() * 12) +
            ' Q' +
            x * 0.84 +
            ' 90 ' +
            x * 0.49 +
            ' 221',
          null,
          '#686a5b69',
          random() * 2,
        )
    }
    c.restore()
  }
  // Glass, condensation, two radial fractures and a fine layer of grain.
  for (const [x, y] of [
    [-224, 207],
    [283, 454],
  ]) {
    for (let i = 0; i < 13; i++) {
      const a = i * 0.48 + random() * 0.22
      let u = x,
        v = y
      for (let j = 0; j < 4 + random() * 5; j++) {
        const d = j * 34 + 11 + random() * 19
        const m = x + d * Math.cos(a) + random() * 15,
          n = y + d * Math.sin(a) + random() * 14
        path('M' + u + ' ' + v + 'L' + m + ' ' + n, null, '#d8f7ed89', 0.65 + random() * 1.55)
        path('M' + u + ' ' + v + 'l-21 13', null, '#c5d4bc4e', 1)
        u = m
        v = n
      }
    }
  }
  for (let i = 0; i < 160; i++) {
    const x = random() * 1024 - 512,
      y = random() * 640
    path(
      'M' + x + ' ' + y + ' l' + random() * 2 + ' ' + random() * 132,
      null,
      '#cbf3fb28',
      random() * 2,
    )
  }
  const data = c.getImageData(0, 0, 1024, 640),
    pixels = data.data
  for (let i = 0; i < pixels.length; i += 4) {
    const n = (random() - 0.5) * 28
    pixels[i] += n
    pixels[i + 1] += n
    pixels[i + 2] += n
  }
  c.putImageData(data, 0, 0)
  return texture(c)
}

export function observationWindows(k, scene) {
  const geo = new T.PlaneGeometry(2.97, 1.88)
  const map = portrait(),
    vigil = { value: 1 }
  const material = new T.MeshStandardMaterial({
    map,
    emissiveMap: map,
    emissive: 0xadbdbb,
    roughness: 0.38,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.vigil = vigil
    shader.fragmentShader =
      'uniform float vigil;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
     #include <emissivemap_fragment>
     vec2 q = (vEmissiveMapUv - vec2(.504,.598))*vec2(1.,.625);
     float eye = exp(-1150.*dot(vec2(abs(q.x)-.07,q.y),vec2(abs(q.x)-.07,q.y)));
     float blackout = 1. - smoothstep(.24,.7,vigil);
     diffuseColor.rgb*=1.-.86*blackout;
     totalEmissiveRadiance*=vigil*vigil;
     totalEmissiveRadiance+=vec3(.66,1.,.95)*eye*(.054+.52*blackout+max(0.,vigil-1.)*4.2);
     totalEmissiveRadiance+=smoothstep(.7,1.,totalEmissiveRadiance.g)*vec3(.73,1.,.97);
   `,
      )
  }
  for (const s of sides) {
    k.local(0, 0, s * 12.28, s === 1 ? 0 : Math.PI, () => {
      k.box(0, 1.84, 0.124, 3.17, 2.06, 0.068, 0x243637, 'steel')
      for (const t of sides) {
        k.box(1.507 * t, 1.84, 0.166, 0.045, 1.95, 0.052, 0x7e8a83, 'steel')
        k.box(0, 1.84 + t * 0.964, 0.166, 3.03, 0.042, 0.048, 0x687376, 'steel')
      }
    })
    const mesh = new T.Mesh(geo, material)
    mesh.position.set(0, 1.84, s * 12.446)
    mesh.rotation.y = s === 1 ? 0 : Math.PI
    mesh.name = 'landscape • isolation'
    mesh.userData.vigil = vigil
    scene.add(mesh)
  }
}

// A stained shroud drapes over the operating table. Its highest fold stays
// within the original cover height and its sides hang inside the side rails.
function shroud(scene) {
  const geometry = new T.PlaneGeometry(1.26, 2.69, 64, 106),
    p = geometry.attributes.position
  const rgb = [],
    color = new T.Color(),
    rust = new T.Color(0x461411),
    random = seeded(679)
  const mound = (x, z, w, d) => Math.exp((-x * x) / (w * w) - (z * z) / (d * d))
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = -p.getY(i),
      a = Math.abs(x)
    const shape = Math.max(
      0.318 * Math.sqrt(mound(x, z + 0.98, 0.167, 0.193)) +
        0.039 * mound(x, z + 1.01, 0.041, 0.078),
      0.308 * mound(x, z + 0.397, 0.373, 0.56) + 0.058 * mound(x, z + 0.59, 0.36, 0.15),
      0.207 * mound(a - 0.31, z + 0.23, 0.105, 0.58),
      0.235 * mound(x, z - 0.134, 0.31, 0.349),
      0.207 * mound(a - 0.142, z - 0.632, 0.15, 0.512),
      0.243 * mound(a - 0.128, z - 1.049 + 0.31 * x, 0.105, 0.189),
    )
    const fold = Math.sin(x * 31 + Math.cos(z * 7) * 1.4) + 0.37 * Math.cos(z * 57 + x * 27)
    const drape = Math.max(0, (a - 0.456) / 0.174)
    const h =
      0.759 +
      shape +
      fold * 0.012 -
      Math.pow(drape, 2.4) * (0.43 + 0.137 * Math.sin(z * 4) + 0.064 * Math.sin(z * 19))
    const dx = Math.sign(x) * (0.677 + 0.016 * fold + 0.006 * Math.cos(z * 34))
    p.setXYZ(i, x + (dx - x) * (1 - Math.pow(1 - drape, 7)), Math.min(1.13, h), z)
    const stain =
      mound(x + 0.12, z + 0.46, 0.198, 0.249) +
      0.58 * mound(x - 0.17, z + 0.53, 0.12, 0.127) +
      0.89 * mound(x * 0.2, z + 0.37 + Math.sin(x * 16) * 0.034, 0.2, 0.086) +
      0.62 * mound(x - 0.28, z - 0.03, 0.066, 0.087)
    color.set(0xd2d3c3).lerp(rust, Math.max(0, Math.min(1, (stain - random() * 0.253) * 1.8)))
    color.multiplyScalar((0.74 + 0.24 * random()) * (1 - 0.26 * drape))
    rgb.push(color.r, color.g, color.b)
  }
  geometry.setAttribute('color', new T.Float32BufferAttribute(rgb, 3))
  geometry.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: T.DoubleSide })
  const sheet = new T.Mesh(geometry, mat)
  sheet.position.set(-13, 0, -0.85)
  sheet.name = 'landscape • theatre'
  sheet.receiveShadow = true
  scene.add(sheet)
}

function transfusion(k, x, z, turn) {
  const { box, pipe, add, local } = k,
    chrome = 0x929d98
  local(x, 0, z, turn, () => {
    pipe([0, 2.71, 0], [0, 5.24, 0], 0.021, chrome, 'steel')
    pipe([-0.39, 2.92, 0], [0.39, 2.92, 0], 0.023, chrome, 'steel')
    for (const s of sides) {
      const u = 0.222 * s,
        y = 2.51 + 0.132 * s
      pipe([u, 2.92, 0], [u, y + 0.223, 0], 0.009, chrome)
      const pouch = new T.SphereGeometry(1, 18, 16),
        p = pouch.attributes.position
      for (let i = 0; i < p.count; i++) {
        const v = p.getY(i)
        p.setXYZ(
          i,
          Math.sign(p.getX(i)) * Math.pow(Math.abs(p.getX(i)), 0.54) * (0.91 - 0.087 * v),
          Math.sign(v) * Math.pow(Math.abs(v), 0.73),
          p.getZ(i) * (0.81 - 0.45 * v),
        )
      }
      pouch.computeVertexNormals()
      add(pouch, u, y, 0, 0.153, 0.272, 0.112, 0x671a14, 'steel')
      add(pouch, u, y + 0.009, 0, 0.172, 0.284, 0.139, chrome, 'glass')
      box(u, y + 0.056, 0.104, 0.189, 0.139, 0.011, 0xd7d5c7)
      for (let j = -4; j < 5; j++)
        box(
          u + j * 0.016,
          y + 0.035,
          0.114,
          0.005 + (j % 3 === 0 ? 0.006 : 0),
          0.061,
          0.003,
          0x13191a,
        )
      box(u, y + 0.085, 0.114, 0.13, 0.013, 0.003, 0x13191a)
      pipe([u, y - 0.272, 0], [u, y - 0.348, 0], 0.023, chrome)
      const tube = new T.CatmullRomCurve3([
        new T.Vector3(u, y - 0.348, 0),
        new T.Vector3(u + 0.06, 1.77, 0.088),
        new T.Vector3(u - 0.05, 1.45, 0.08),
        new T.Vector3(u + 0.041, 1.108 + s * 0.12, 0.074),
      ])
      add(new T.TubeGeometry(tube, 18, 0.009, 5, false), 0, 0, 0, 1, 1, 1, 0x692417)
    }
  })
}

export function operatingTheatre(k, scene) {
  if (scene) shroud(scene)
  transfusion(k, -17.638, -6.114, 0)
  transfusion(k, -9.44, 0.605, -Math.PI * 0.5)
  transfusion(k, 3.62, -2.57, 0)
  transfusion(k, -3.61, 4.4, 0)
  const random = seeded(841)
  const stain = new T.CircleGeometry(1, 11)
  // Repeated drips on the tiles under the old trolley. Keep the blood
  // concentrated beneath it so the fight over armor remains easy to read.
  for (const s of sides) {
    for (let i = 0; i < 92; i++) {
      const x = -13 + s * (0.46 + random() * 1.11)
      const z = -1.11 + (random() - 0.5) * 1.79
      const r = 0.008 + 0.18 * random() ** 3
      k.add(
        stain,
        x,
        0.005 + random() * 0.004,
        z,
        r,
        0.72 * r,
        1,
        i % 4 ? 0x471819 : 0x341313,
        'grain',
        random() * Math.PI,
        -Math.PI * 0.5,
      )
    }
    for (let i = 0; i < 34; i++) {
      const t = random() * Math.PI * 2
      k.add(
        stain,
        -13 + s * (0.75 + 0.38 * Math.cos(t)),
        0.003 + random() * 0.002,
        -1.29 + 0.26 * Math.sin(t),
        0.255,
        0.233,
        1,
        0x351716,
        'grain',
        t,
        -Math.PI * 0.5,
      )
    }
  }
}
