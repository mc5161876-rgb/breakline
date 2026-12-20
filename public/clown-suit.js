import * as T from './three.js'
import { squeezes } from './finale.js'
import { clownFace } from './clown-face.js'

// Both costumes fit a separate copy of the losing player's rig. The
// animated game character, hit shape and saved wardrobe are untouched.
const { sin, cos, PI } = Math,
  tau = 2 * PI
const ease = (t, a, b) => T.MathUtils.smoothstep(t, a, b)
const v = (x, y, z) => new T.Vector3(x, y, z)
const reds = [0xdc1536, 0xff384e, 0xf26023],
  blue = 0x00adcb,
  gold = 0xffc622,
  paper = 0xfffaf2
function tailor({ coat: suit, active }) {
  const m = suit.material.clone()
  m.roughness = 0.86
  m.onBeforeCompile = (shader) => {
    shader.uniforms.customFace = active
    shader.vertexShader =
      'varying vec3 fit;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n fit=position;',
      )
    shader.fragmentShader =
      'varying vec3 fit; uniform float customFace;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    vec3 p = fit;
    // Remove the pack and its low side pocket. The forearm is well
    // forward of this seam and keeps its full outline through the bow.
    float back=mix(.112,.008,smoothstep(.124,.151,-p.x));
    if(p.z>back && p.y>1.01 && p.x<.205) discard;
    if(customFace>.5 && p.y>1.478) discard;
    float shade=clamp(.31+dot(diffuseColor.rgb,vec3(1.4,1.4,.8)),.17,1.06);
    // The old helmet lip goes behind the fabric brow instead of peeking
    // below it. Only trim the rigid, hidden forehead portion.
    if (p.y>1.662 && p.z<-.197 && abs(p.x-.022)<.108) discard;
    if (p.y<1.517 || (p.y<1.614&&(abs(p.x-.019)>.109 || p.z>-.03))) {
      vec3 blue=vec3(.009,.25,.62),red=vec3(.97,.035,.105);
      vec3 base=mix(blue,vec3(1.,.63,.026),step(0.,p.x-.015));
      vec2 uv=vec2(p.x+p.z*.53,p.y)*11.;
      uv.x+=.5*floor(uv.y);
      float dots=1.-smoothstep(.173,.206,distance(fract(uv),vec2(.5)));
      base=mix(base,p.x>.015?red:vec3(.97,.95,.72),dots*.9);
      if(p.z<-.11 && abs(p.x-.02)<.206){
        float strap=abs(abs(p.x-.02)-.101+.15*(1.26-p.y));
        base=mix(base,red,1.-smoothstep(.018,.023,strap));
        if(abs(strap-.016)<.0025)base=vec3(.97,.82,.62);
      }
      diffuseColor.rgb=base*shade;
    } else if (p.y<1.692 && p.z<-.145 && abs(p.x-.017)<.106) {
      vec2 f=vec2(p.x-.017,p.y-1.62);
      vec3 c=diffuseColor.rgb;
      float face=1.-smoothstep(.79,1.,length(f/vec2(.104,.117)));
      float eye=length(vec2((abs(f.x)-.034)*1.14,(f.y-.034)*2.35));
      float keep=smoothstep(.022,.034,eye);

      vec3 base=mix(c,vec3(1.,.921,.79)*clamp(.18+dot(c,vec3(.9,1.33,1.3)),.16,1.),.74*keep);
      float curl=abs(f.y+.033-.015*pow(abs(f.x/.042),1.7));
      base=mix(base,vec3(.94,.014,.045)*shade,(1.-smoothstep(.005,.009,curl))*(1.-smoothstep(.038,.048,abs(f.x))));
      float cheeks=length(vec2(abs(f.x)-.062,f.y+.003));
      base=mix(base,vec3(1.,.067,.113),.76*(1.-smoothstep(.008,.019,cheeks)));
      float eyeMark=abs(abs(f.x)-.036)+abs(f.y-.012)*.52;
      base=mix(base,vec3(.012,.222,.641),.95*(1.-smoothstep(.007,.011,eyeMark)));
      diffuseColor.rgb=mix(c,base,face);
    }
    `,
      )
  }
  suit.material = m
}
function ruff(parent, y, r, shade, offset, metal) {
  const geo = new T.BufferGeometry(),
    pos = [],
    color = [],
    idx = []
  for (let i = 0; i <= 256; i++) {
    const a = (i * tau) / 256
    for (let j = 0; j <= 6; j++) {
      const t = j / 6
      const d = 0.056 + t * (r - 0.056) + 0.009 * sin(12 * a + offset) * t
      // The folds collect shade at the neck and beneath each pleat.
      const wave = sin(18 * a + offset)
      const light = (0.34 + 0.42 * t) * (0.8 + 0.2 * wave)
      color.push(light, light, light + 0.047 * (1 - t))
      pos.push(
        d * cos(a),
        y + 0.024 * sin(a) - 0.029 * t + 0.04 * wave * t,
        d * sin(a) * 0.84 - 0.063 - 0.035 * (1 - t),
      )
      if (i > 0 && j > 0) {
        const p = i * 7 + j
        idx.push(p - 8, p - 7, p - 1, p - 1, p - 7, p)
      }
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mat = new T.MeshStandardMaterial({
    color: shade,
    vertexColors: true,
    side: T.DoubleSide,
    metalness: metal,
    roughness: 0.59,
  })
  parent.add(new T.Mesh(geo, mat))
}
export function clownSuit(body, rig) {
  const torso = body.getObjectByName('Torso')
  const cap = new T.Group()
  torso.add(cap)
  cap.position.set(rig ? 0.017 : 0.028, -0.916 - (rig ? 0 : 0.012), 0)
  let seed = 982375
  const rnd = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const palette = [
    0xf43647, 0xff6210, 0xffb900, 0xffdb3b, 0x25c98b, 0x00bad8, 0x227df0, 0x9140da, 0xf5369b,
  ]
  const materials = new Map()
  function material(color, rough = 0.58, metal = 0.03) {
    let k = color + '-' + rough + '-' + metal
    if (!materials.has(k))
      materials.set(k, new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal }))
    return materials.get(k)
  }
  const ball = new T.SphereGeometry(1, 20, 12)
  function mesh(parent, shape, mat, x, y, z, a = 1, b = a, c = a) {
    const m = new T.Mesh(shape, mat)
    m.position.set(x, y, z)
    m.scale.set(a, b, c)
    parent.add(m)
    return m
  }
  const sphere = (p, c, ...dims) => mesh(p, ball, material(c), ...dims)
  // Harbor has a helmet and Flint wears a raised quiff. A velvet band
  // sits on the forehead (not on the rotating wig), so even at the bottom
  // of the bow the gap between the curls never reveals a helmet mount.
  const band = new T.CylinderGeometry(0.144, 0.144, 0.057, 48, 1, true, 1.96, 2.36)
  const edge = new T.CylinderGeometry(0.145, 0.145, 0.004, 48, 1, true, 1.96, 2.36)
  const depth = rig ? 0.81 : 0.98
  const height = rig ? 1.72 : 1.715
  mesh(cap, band, material(0xbd1340, 0.78), 0, height, -0.113, 1, 1, depth)
  mesh(cap, edge, material(gold, 0.42, 0.52), 0, height - 0.024, -0.113, 1, 1, depth)
  const wig = new T.Group()
  wig.position.set(0, 1.68, -0.117)
  cap.add(wig)
  // The closely packed curls are one instanced mesh under the hat.
  const tufts = []
  const fluff = new T.SphereGeometry(1, 11, 8)
  const pts = fluff.getAttribute('position')
  for (let i = 0; i < pts.count; i++) {
    const a = pts.getX(i),
      b = pts.getY(i),
      c = pts.getZ(i)
    const w = 1 + 0.042 * sin(a * 13 + c * 4) * cos(b * 12) + 0.027 * sin(c * 15 + a * 5)
    pts.setXYZ(i, a * w, b * w, c * w)
  }
  fluff.computeVertexNormals()
  for (let i = 0; i < 24; i++) {
    const angle = -0.37 + 3.88 * (i / 23)
    const x = Math.cos(angle),
      y = Math.sin(angle),
      radius = 0.14 + 0.011 * Math.cos(i * 3)
    const shade = palette[Math.min(palette.length - 1, Math.floor((i / 24) * palette.length))]
    const tint = new T.Color(shade)
    for (let k = 0; k < 5; k++) {
      const weight = (k / 4) * 2 - 1
      if (k === 0 && i % 2) continue
      const r = 0.048 + 0.015 * rnd()
      const dx = radius * x + 0.024 * (rnd() - 0.5)
      const dy = radius * y + 0.016 * (rnd() - 0.5) - 0.025 * weight * weight
      const c = tint.clone().offsetHSL(0.045 * (rnd() - 0.5), 0, 0.12 * (rnd() - 0.5))
      const dz = weight * 0.077 + 0.022 * rnd()
      tufts.push([dx, dy, dz, r, c])
      for (let u = 0; u < 5; u++) {
        const b = rnd() * tau,
          a = rnd() * PI
        const puff = tint.clone().offsetHSL(0.04 * (rnd() - 0.5), 0, 0.15 * (rnd() - 0.5))
        tufts.push([
          dx + r * 0.86 * sin(a) * cos(b),
          dy + r * 0.84 * sin(a) * sin(b),
          dz - r * 0.8 * cos(a),
          r * (0.235 + rnd() * 0.21),
          puff,
        ])
      }
    }
  }
  // A second line of shorter curls scallops the brow. Keep it in the
  // original hair draw and leave the gold piping over the eyes visible.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.032
    const y = 0.075 - 0.002 * i * i + 0.005 * sin(i * 4)
    const z = (rig ? -0.098 : -0.126) + 0.003 * i * i
    const c = new T.Color(palette[4 - Math.round(i * 0.65)])
    const r = 0.037 + 0.006 * rnd()
    tufts.push([x, y, z, r, c])
    for (let j = 0; j < 6; j++) {
      const a = (j * tau) / 6
      const tint = c.clone().offsetHSL(0.06 * (rnd() - 0.5), 0, 0.12 * (rnd() - 0.5))
      tufts.push([
        x + r * 0.7 * sin(a),
        y + r * 0.7 * cos(a),
        z - r * 0.65,
        r * (0.29 + 0.11 * rnd()),
        tint,
      ])
    }
  }
  const hair = new T.InstancedMesh(fluff, material(0xffffff, 0.92), tufts.length)
  const matrix = new T.Matrix4()
  tufts.forEach(([x, y, z, r, c], index) => {
    hair.setColorAt(index, c)
    hair.setMatrixAt(index, matrix.makeScale(r, r * 0.94, r * 0.97).setPosition(x, y, z))
  })
  wig.add(hair)
  const hat = new T.Group()
  wig.add(hat)
  hat.position.set(0.048, 0.161, -0.023)
  sphere(hat, 0x13273e, 0, 0, 0, 0.098, 0.011, 0.092)
  const tube = (t, b, h) => new T.CylinderGeometry(t, b, h, 40, 1)
  mesh(hat, tube(0.066, 0.059, 0.083), material(0x162d4b), 0, 0.041, 0)
  mesh(hat, tube(0.063, 0.061, 0.022), material(reds[0]), 0, 0.021, 0)
  mesh(hat, tube(0.064, 0.064, 0.005), material(gold, 0.37, 0.65), 0, 0.034, 0)
  mesh(hat, tube(0.067, 0.067, 0.004), material(gold, 0.34, 0.62), 0, 0.082, 0)
  sphere(hat, gold, 0, 0.021, -0.065, 0.009)
  const nose = mesh(
    cap,
    ball,
    material(0xeb122b, 0.235, 0.08),
    0.004,
    1.618,
    -0.242,
    0.041,
    0.039,
    0.039,
  )
  nose.name = 'Rubber nose'
  sphere(nose, 0xffb7b4, 0.35, 0.48, -0.79, 0.106, 0.083, 0.067)
  ruff(cap, 1.478, 0.253, 0x0399c9, 1, 0.05)
  ruff(cap, 1.489, 0.241, 0xffdc54, 0.48, 0.18)
  ruff(cap, 1.51, 0.238, paper, 0, 0.02)
  // A soft inner binding sits over the original crew's shirt or necklace
  // seam. Follow the same pitch as the innermost row of gathered pleats.
  const inner = mesh(
    cap,
    new T.TorusGeometry(0.067, 0.016, 9, 40),
    material(0xc21b3a),
    0,
    1.512,
    -0.101,
    1.1,
    1.03,
    1,
  )
  inner.rotation.x = PI / 2 - 0.23
  const face = clownFace(body, cap, inner)
  tailor(face)
  const bow = new T.Group()
  bow.position.set(0, 1.391, -0.249)
  cap.add(bow)
  for (const s of [-1, 1]) {
    const wing = mesh(
      bow,
      tube(0.071, 0.022, 0.112),
      material(reds[0], 0.38),
      s * 0.075,
      0.0,
      0,
      0.96,
      1,
      0.52,
    )
    wing.rotation.z = -s * 1.5
    for (let i = 0; i < 5; i++) {
      sphere(
        bow,
        i % 2 ? gold : paper,
        s * (0.069 + 0.037 * (i % 2)),
        (i === 4 ? 0 : i < 2 ? 1 : -1) * (i % 2 ? 0.042 : 0.025),
        i % 2 ? -0.024 : -0.022,
        0.008,
        0.008,
        0.006,
      )
    }
  }
  sphere(bow, reds[1], 0, 0, -0.008, 0.038, 0.043, 0.03)
  sphere(bow, gold, 0, 0, -0.03, 0.022, 0.022, 0.012)
  for (let i = 0; i < 3; i++)
    sphere(cap, [0x055ba4, 0xe91b37, 0xff9b09][i], 0, 1.274 - 0.109 * i, -0.198, 0.038)
  // Target the centre of the gloved palm. Rotate the elbow around the
  // shoulder-to-palm line so the nose is still visible through the squeeze.
  function arm(sign) {
    const name = sign < 0 ? 'Left' : 'Right'
    const upper = body.getObjectByName(name + 'Arm')
    const lower = body.getObjectByName(name + 'ForeArm')
    const shoulder = upper.position.clone().add(torso.position)
    const hand = sign < 0 ? v(0.018, 1.389, -0.625) : v(0.162, 1.337, -0.37)
    const fore = hand.sub(shoulder).sub(lower.position)
    const a = lower.position.length(),
      b = fore.length()
    const direction = lower.position.clone().normalize()
    fore.normalize()
    const line = v(),
      pole = v(),
      tip = v(),
      joint = v(),
      twist = new T.Quaternion()
    const inv = new T.Quaternion()
    return (t, up, touch, squeeze, exit, compact) => {
      const bounce = Math.sin(12 * t + sign) * 0.038
      // On narrow screens greet the camera with bent elbows. Interpolate
      // to the identical palm contact for both squeezes at every aspect.
      const bend = compact * (1 - ease(touch, 0.4, 0.8))
      line.set(
        sign * (0.48 + 0.06 * up) * (1 - 0.42 * bend),
        1.13 + 0.375 * up + bounce - 0.11 * exit + 0.08 * bend,
        -0.27 - 0.063 * up - 0.1 * bend,
      )
      if (sign === 1) {
        const offset = rig ? 0 : 0.012
        // The palm comes in from the side, compresses and springs away.
        tip.set(
          0.149 + offset - 0.04 * squeeze,
          1.563 - offset + 0.017 * squeeze,
          -0.296 + 0.026 * squeeze,
        )
        line.lerp(tip, touch)
      } else {
        line.x -= exit * 0.113 * (1 - 0.63 * compact)
        line.y += 0.115 * Math.sin(t * 10.2) * exit
      }
      line.sub(shoulder)
      const d = T.MathUtils.clamp(line.length(), Math.abs(a - b) + 0.001, a + b - 0.003)
      line.normalize()
      const along = (a * a + d * d - b * b) / (2 * d)
      pole.set(0.79 * sign, -1, 0.07)
      pole.addScaledVector(line, -pole.dot(line)).normalize()
      joint
        .copy(line)
        .multiplyScalar(along)
        .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
      tip.copy(line).multiplyScalar(d).sub(joint).normalize()
      upper.quaternion.setFromUnitVectors(direction, joint.normalize())
      tip.applyQuaternion(inv.copy(upper.quaternion).invert())
      lower.quaternion.setFromUnitVectors(fore, tip)
      lower.quaternion.premultiply(
        twist.setFromAxisAngle(tip, sign > 0 ? -0.56 * up + 0.89 * touch : 0.33 * up - 0.47 * exit),
      )
    }
  }
  const left = arm(-1),
    right = arm(1)
  return (t, reduced = false, compact = 0) => {
    face.fit()
    const rise = ease(t, 0, 0.19),
      exit = ease(t, 1.21, 1.68)
    const pop = (at) => ease(t, at - 0.075, at + 0.023) - ease(t, at + 0.039, at + 0.141)
    const squeeze = pop(squeezes[0]) + pop(squeezes[1])
    const touch =
      ease(t, 0.27, 0.64) -
      ease(t, 1.21, 1.48) -
      0.18 * ease(t, 0.76, 0.88) * (1 - ease(t, 0.9, 1.025))
    const up = ease(t, 0.035, 0.31) - 0.69 * ease(t, 1.79, 2.15)
    const recoil = reduced ? 0 : Math.sin(t * 19) * Math.exp(-t * 5)
    const bowDown = ease(t, 1.52, 1.78) - ease(t, 1.81, 2.18)
    body.position.y = (-1 + rise) * 0.39 + 0.062 * recoil - 0.048 * up - 0.06 * bowDown
    body.rotation.y = PI - 0.11 + 0.16 * up - 0.13 * recoil - 0.18 * exit
    torso.rotation.z = 0.095 * up + 0.058 * recoil - 0.175 * exit + 0.041 * squeeze
    torso.rotation.x = 0.047 - 0.096 * up + 0.067 * recoil - 0.28 * bowDown - 0.052 * squeeze
    wig.rotation.z = 0.026 * sin(t * 11) + 0.14 * recoil + 0.09 * squeeze
    wig.position.y = 1.68 + 0.009 * recoil - 0.014 * squeeze + 0.016 * bowDown
    hat.rotation.z =
      -0.29 + 0.24 * recoil + 0.21 * up - 0.38 * exit + 0.32 * bowDown + 0.1 * squeeze
    bow.rotation.z =
      0.19 * sin(t * 24) * Math.exp(-t * 2.8) + 0.09 + 0.18 * squeeze + 0.19 * bowDown
    const radius = 0.038 + 0.009 * recoil
    nose.position.z = -0.242 + 0.017 * squeeze
    nose.scale.set(
      radius * (1 - 0.31 * squeeze),
      radius * (1 + 0.21 * squeeze),
      radius * (1 - 0.22 * squeeze),
    )
    left(t, up, 0, 0, exit, compact)
    right(t, up, touch, squeeze, exit, compact)
  }
}
