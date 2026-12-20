import * as T from './three.js'

// UVs follow the two contours of each blade. The tip is at the right edge
// of the canvas, and the first few and last rows wrap over physical bevels.
function paint(name) {
  const pad = document.createElement('canvas')
  pad.width = 1024
  pad.height = 192
  const ctx = pad.getContext('2d', { alpha: false })
  const { width: w, height: h } = pad
  const line = (path, color, size = 1) => {
    ctx.lineWidth = size
    ctx.strokeStyle = color
    ctx.stroke(new Path2D(path))
  }
  const fill = (path, color) => {
    ctx.fillStyle = color
    ctx.fill(new Path2D(path))
  }
  function ribbon(y, height, ...colors) {
    const ramp = ctx.createLinearGradient(0, y, 0, y + height)
    colors.forEach((color, i) => ramp.addColorStop(i / (colors.length - 1), color))
    ctx.fillStyle = ramp
    ctx.fillRect(0, y, w, height)
  }
  let seed = 17312
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  if (name === 'Sabre') {
    // The astrolabe on the guard continues into a hand-plotted sky chart.
    ribbon(0, h, '#89adb7', '#17477f', '#0f1645', '#394492', '#88d9df')
    line('M0 19H1024M0 117H1024', '#030e21', 14)
    line('M0 20H1024M0 116H1024', '#ffc862', 3.4)
    for (let j = 0; j < 215; j++) {
      ctx.fillStyle = j % 2 ? '#92dadd' : '#f8eece'
      ctx.fillRect(random() * w, 24 + random() * 85, 0.6 + random() * 2, 1.2 + random() * 3)
    }
    for (let j = -3; j < 5; j++) {
      ctx.beginPath()
      ctx.ellipse(405 + j * 130, 308, 268, 255, 0, 0, Math.PI * 2)
      ctx.strokeStyle = '#93d5f077'
      ctx.lineWidth = 1.8
      ctx.stroke()
    }
    const chart = [
      [66, 62, 18],
      [128, 92, 6],
      [227, 43, 11],
      [270, 70, 8],
      [372, 64, 22],
      [469, 95, 10],
      [515, 60, 6],
      [661, 69, 10],
      [692, 42, 9],
      [775, 88, 12],
      [956, 60, 10],
    ]
    line('M' + chart.map(([x, y]) => x + ' ' + y).join('L'), '#ffca71', 2.1)
    for (const [x, y, size] of chart) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(size / 20, size / 12)
      const star = 'M0 -20L3 -3L17 0L3 3L0 20L-3 3L-17 0L-3 -3Z'
      line(star, '#101844', 6)
      fill(star, '#fff4bb')
      if (size > 15) line('M0 -25L20 0L0 25L-20 0Z', '#ffd074', 1.8)
      ctx.restore()
    }
    for (let x = 0; x < w; x += 8) line('M' + x + ' 12v' + (x % 40 === 0 ? 8 : 4), '#fed39b', 1.5)
  } else if (name === 'Shear long') {
    ribbon(0, h, '#541430', '#ca1725', '#fa3c36', '#a1152d', '#220f23')
    for (let j = -1; j < 12; j++) {
      ctx.save()
      ctx.translate(j * 96 - 8, 0)
      const stroke = '#600f2a'
      for (let i = 0; i < 4; i++) {
        ctx.translate(0, 23)
        line('M0 23Q48 -21 96 23M0 23Q48 -8 96 23', stroke, 2.6)
      }
      ctx.restore()
    }
    line('M0 23H1024M0 127H1024', '#271720', 13)
    line('M0 21H1024M0 131H1024', '#ffcd7c', 4)
    fill('M0 23H128L334 119H213L0 63Z', '#211b2c')
    fill('M98 49L160 49L245 94H185Z', '#fff7de')
    fill('M535 120L763 26H1024V121L908 38L698 118Z', '#801128')
    line('M86 117L305 27M335 118L580 25M693 117L899 25', '#ffc474', 5)
    line('M530 120L764 28M825 113L900 66', '#211626', 11)
    for (let x = 338; x < 580; x += 18) line('M' + x + ' 74l8 -15', '#f8cb78', 3)
  } else if (name === 'Butterfly') {
    // The scales are drawn individually. A forked black vein continues from
    // each cell to the next along the spear point.
    ribbon(0, h, '#211530', '#5d239f', '#ad57da', '#30c8ea', '#160e2c')
    for (let j = 0; j < 11; j++) {
      ctx.save()
      ctx.translate(-118 + 106 * j, 0)
      const panel = 'M-19 132Q18 90 7 12Q76 18 111 120L51 149Z'
      fill(panel, j % 2 ? '#592d9e' : '#7859dd')
      line(panel, '#201638', 6)
      fill('M15 22Q75 32 82 114Q39 76 15 22Z', j % 2 ? '#e9aeff' : '#7dfbff')
      fill('M28 85Q39 103 74 122L-1 121Q18 113 28 85Z', '#592093')
      for (let i = 0; i < 20; i++)
        line('M' + (29 + random() * 50) + ' ' + (55 + random() * 51) + 'l8 12', '#ecceff6e', 1.4)
      ctx.restore()
    }
    line('M0 116Q340 143 1030 102M0 15H1024', '#211537', 16)
    for (let j = 0; j < 28; j++) {
      ctx.fillStyle = j % 2 ? '#d1f6ff' : '#b89bff'
      ctx.beginPath()
      ctx.ellipse(17 + j * 39, 126 - 19 * (j / 27) ** 2, j % 2 ? 4 : 7, 5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  } else if (name === 'Switchclaw') {
    ribbon(0, h, '#d4e5f9', '#2a3551', '#131624', '#2e102b', '#ed337f')
    for (let j = 0; j < 10; j++) {
      ctx.save()
      ctx.translate(j * 112 - 23, 0)
      fill('M0 42H64L94 63L37 96H-12L48 61Z', j % 3 ? '#a9346c' : '#ff618a')
      line('M4 29H78L124 64L53 112H23M5 107H-9', '#ffa4d3', 3.4)
      line('M13 36H70L110 65L62 99', '#1e1325', 7)
      fill('M33 56H67L72 61H21Z', '#f9e1ea')
      ctx.restore()
    }
    line('M0 14H1024M0 136H1024', '#f3417c', 9)
  } else if (name === 'Crescent') {
    ribbon(0, h, '#e78b47', '#673830', '#271d29', '#393343', '#b46435')
    for (let j = 0; j < 3800; j++) {
      ctx.fillStyle = j % 2 ? '#fff0e414' : '#0801111a'
      ctx.beginPath()
      ctx.ellipse(
        random() * w,
        random() * h,
        random() * 9,
        random() * 5,
        random() * 3,
        0,
        Math.PI * 2,
      )
      ctx.fill()
    }
    for (let i = -2; i < 20; i++) {
      ctx.save()
      ctx.translate(i * 63, 0)
      const plait = 'M-42 37L48 102L82 86L12 37L-18 56L55 110'
      line(plait, '#301622', 14)
      line(plait, i % 2 ? '#df7b44' : '#efa652', 7)
      line('M-42 34L49 98L79 84', '#ffe3a6', 1.8)
      ctx.restore()
    }
    for (const x of [4, 200, 512, 824, 1020]) {
      ctx.save()
      ctx.translate(x, 0)
      fill('M-48 72L0 21L48 72L0 127Z', '#271d29')
      line('M-41 72L0 27L41 72L0 117Z', '#f1af62', 4)
      fill('M-28 70L0 46L28 70L0 96Z', '#c37646')
      fill('M-15 71L0 57L15 71L0 86Z', '#fff0c5')
      ctx.restore()
    }
    line('M0 16H1024M0 136H1024', '#ffd977', 5)
  } else if (name === 'Machete') {
    ribbon(0, h, '#6d8790', '#182a37', '#36444d', '#131e24', '#d1d6d5')
    // Reflective diagonal markings, interrupted at the fuller.
    for (const x of [60, 122, 184, 560, 622, 684, 746, 808, 870, 932]) {
      fill('M' + x + ' 0h41l49 134h-41Z', x < 500 ? '#fcbb30' : '#ff6522')
    }
    line('M0 15H1024M0 125H1024', '#0e1d26', 11)
    line('M0 11H1024M0 130H1024', '#fff0bd', 3)
    line('M244 39H591M272 104H615', '#121e24', 14)
    line('M247 36H591M273 101H613', '#94a9aa', 1.6)
    fill('M273 74L312 49L357 74L312 97Z', '#ff7226')
    fill('M296 73L312 62L330 73L312 85Z', '#202733')
    for (const x of [380, 425, 470, 515])
      fill('M' + x + ' 57h18l16 17l-16 17h-18l16 -17Z', '#fff1bb')
    for (let i = 0; i < 1950; i++)
      line(
        'M' +
          random() * w +
          ' ' +
          random() * h +
          'l' +
          (2 + random() * 21) +
          ' ' +
          (random() - 0.47) * 8,
        i % 2 ? '#161d23aa' : '#d4e1dd44',
        0.5 + random() * 1.1,
      )
  } else if (name === 'Talon') {
    ribbon(0, h, '#2f1118', '#d81a18', '#8c131a', '#300e20')
    // Layered, copper-veined feathers. Hard accents echo the separate fin.
    for (let i = 0; i < 12; i++) {
      ctx.save()
      ctx.translate(i * 95 - 64, 3)
      const feather = 'M0 84Q30 41 194 18Q152 37 96 89L142 85L87 120Q50 134 0 121Z'
      fill(feather, i % 2 ? '#f04420' : '#9d1823')
      line(feather, '#571424', 5)
      line('M-8 116Q46 66 162 33M31 114Q69 97 85 74', '#ffc36c', 3)
      ctx.restore()
    }
    line('M0 132Q300 150 1024 119', '#ffcc6a', 5)
    line('M0 15H1024', '#ffc773', 6)
  } else {
    ribbon(0, h, '#174748', '#031630', '#096769', '#041528')
    for (let i = 0; i < 7; i++) {
      ctx.save()
      ctx.translate(i * 156 - 40, 2)
      fill('M0 43L32 18H141L104 43Z', '#68ffe4')
      line('M18 56H64L100 95H160L195 58H227M-15 102H67L99 132H141', '#58e4d6', 5)
      line('M-34 76H59L106 119H159L180 101', '#b5db4f', 3)
      fill('M28 84H47L54 91H23Z', '#e2f9df')
      ctx.restore()
    }
    line('M0 9H1024M0 141H1024', '#b8ffe8', 7)
  }
  ribbon(0, 8, '#4f6975', '#ebf4f4', '#719097')
  ribbon(145, 47, '#c8d4cf', '#6b848f', '#b6d1db', '#f5fdfe')
  line('M0 148H1024M0 189H1024', '#faffff', 2)
  const map = new T.CanvasTexture(pad)
  map.colorSpace = T.SRGBColorSpace
  map.flipY = false
  map.anisotropy = 4
  return map
}

export function bladeSurface(name) {
  const m = new T.MeshStandardMaterial({
    map: paint(name),
    roughness: 0.29,
    metalness: 0.69,
    side: T.DoubleSide,
  })
  m.name = 'Etched blade'
  m.userData.sweep = new T.Vector2()
  return m
}

// Reuse the first-person occlusion, daylight and wear passes. The polished
// cutting edge reflects a long strip of sky as the wrist changes angle.
export const etched = `
  vec2 bladeUv=vMapUv;
  vec3 R=reflect(-normalize(vViewPosition),normal);
  float face=smoothstep(.72,.78,bladeUv.y)+1.-smoothstep(.036,.065,bladeUv.y);
  float band=dot(R,vec3(.48,.73,.21))+.77*bladeUv.x-.52+.04*brush;
  float strip=1.-smoothstep(.015,.20,abs(band));
  float hair=1.-smoothstep(.001,.023,abs(band-.22));
  float glint=(strip*.8+hair*.21)*(.32+.73*face);
  if(armLight && sweep.y>0.) {
    float d=abs(bladeUv.x-sweep.x);
    float spark=(1.-smoothstep(.002,.044,d))*(.7+1.6*diffuseColor.g);
    float glow=(1.-smoothstep(.016,.19,d))*.37;
    totalEmissiveRadiance+=sweep.y*(1.-face)*(vec3(.78,.67,.28)*spark+vec3(.25,.71,1.)*glow);
  }
  roughnessFactor=clamp(.325+.123*patina+.034*brush-.109*face+.12*scrape,.16,.47);
  metalnessFactor=.52+.33*face;
  normal=normalize(normal+vec3(.008*fleck,.015*brush,.013*patina));
  diffuseColor.rgb*=1.06+.18*brush+.06*fleck;
  totalEmissiveRadiance+=diffuseColor.rgb*(.25+.19*face+.65*glint);
  totalEmissiveRadiance+=vec3(.58,.85,1.)*(.2+.29*face)*glint;
`
export const fittings = `
  float rubber=1.-smoothstep(.013,.069,diffuseColor.r);
  roughnessFactor=clamp(.28+.33*rubber+.2*patina+.07*fleck,.19,.72);
  metalnessFactor=.79-.53*rubber;
  totalEmissiveRadiance+=diffuseColor.rgb*(.11+.12*step(.7,diffuseColor.g));
`
