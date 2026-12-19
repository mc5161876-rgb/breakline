import * as T from './three.js'

// In glove-rig units, negative Z points along the shot. The barrel and
// sight rib stay fixed while the cutaway slide travels around the chamber.
export const muzzle = { y: 0.108, z: -2.36 }
const gold = 0xffba45,
  pale = 0xffdf82,
  edge = 0xba6816,
  bronze = 0x72390d
const black = 0x0d0f14,
  steel = 0x2b2c34,
  blue = 0xf0e1a3

// Bake each rigid part into one draw. Replays and the other player's rig
// share these buffers, but keep their own pose while switching cameras.
function part(name, material, design) {
  const positions = [],
    colors = [],
    normals = []
  const color = new T.Color()
  function add(shape, tint, x, y, z) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const { position, normal } = g.attributes
    color.setHex(tint)
    for (let i = 0; i < position.count; i++) {
      positions.push(position.getX(i) + x, position.getY(i) + y, position.getZ(i) + z)
      normals.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      // Soft edge falloff and fine brushed variation on the broad flats.
      const v = position.getY(i) + y
      const tintScale = 0.85 + 0.13 * Math.cos((v - 0.15) * 10)
      colors.push(color.r * tintScale, color.g * tintScale, color.b * tintScale)
    }
  }
  const box = (tint, x, y, z, w, h, d, tilt = 0) =>
    add(new T.BoxGeometry(w, h, d).rotateX(tilt), tint, x, y, z)
  const pin = (tint, x, y, z, r, h, side = false) =>
    add(
      new T.CylinderGeometry(r, r, h, 24).rotateX(Math.PI / 2).rotateY(side ? Math.PI / 2 : 0),
      tint,
      x,
      y,
      z,
    )
  function profile(tint, x, width, points, bevel = 0.009) {
    const outline = new T.Shape(points.map(([z, y]) => new T.Vector2(-z, y)))
    const g = new T.ExtrudeGeometry(outline, {
      depth: width - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      bevelEnabled: !!bevel,
    })
    g.translate(0, 0, bevel - width / 2).rotateY(Math.PI / 2)
    add(g, tint, x, 0, 0)
  }
  function section(tint, front, back, outline, bevel = 0.009) {
    const g = new T.ExtrudeGeometry(new T.Shape(outline.map(([x, y]) => new T.Vector2(x, y))), {
      depth: back - front - 2 * bevel,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    })
    add(g, tint, 0, 0, front + bevel)
  }
  design(box, pin, profile, section)
  const g = new T.BufferGeometry()
  for (const [key, values] of [
    ['position', positions],
    ['color', colors],
    ['normal', normals],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(values, 3))
  const mesh = new T.Mesh(g, material)
  mesh.name = name
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

export function goldPistol(environment) {
  const polished = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.72,
    roughness: 0.245,
    envMap: environment,
    envMapIntensity: 0.63,
  })

  polished.onBeforeCompile = (shader) => {
    const attr = 'varying vec3 alloyPos;\n'
    shader.vertexShader =
      attr +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nalloyPos=position;',
      )
    shader.fragmentShader =
      attr +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
      float plated=step(.11,diffuseColor.r);
      vec3 p=alloyPos;
      float detail=1.-smoothstep(.006,.024,length(fwidth(p)));
      float grain=fract(sin(dot(floor(p*117.),vec3(13.175,58.193,37.323)))*3154.29)-.5;
      float brush=sin(960.*p.y+1.1*sin(p.z*2.))*.5;
      float weave=sin(130.*p.y+72.*p.z)*sin(146.*p.y-83.*p.z);
      normal=normalize(normal+detail*(vec3(grain,brush,-grain)*.014+vec3(weave,grain,grain)*(1.-plated)*.17));
      roughnessFactor=mix(.54,.215,plated)+detail*grain*.09;
      metalnessFactor=mix(.15,.9,plated);
      // Smooth facets pick up a narrow strip of bright sky and a softer ground reflection.
      vec3 r=reflect(-normalize(vViewPosition),normal);
      float sky=r.y-.22*r.x+.18*r.z+.16*p.y;
      float rim=1.-smoothstep(.0,.055,abs(sky+.072));
      float low=1.-smoothstep(.01,.24,abs(sky+.58));
      vec3 film=vec3(1.,.47,.115)*(.024+.21*low+.32*smoothstep(.01,.24,sky));
      film+=vec3(1.,.66,.28)*rim*.74;
      float crest=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      totalEmissiveRadiance+=plated*(film+crest*vec3(.38,.21,.057))*(.42+.58*diffuseColor.r);
      float bevel = smoothstep(.13,.4,abs(r.x));
      float contrast = .39+.61*smoothstep(-.12,.09,p.y+.14*r.z);
      float line=1.-smoothstep(0.,.015,abs(p.y+.06+.09*r.z));
      diffuseColor.rgb*=mix(1.,contrast+.23*line*bevel,plated);
      totalEmissiveRadiance*=mix(1.,contrast,plated);
      diffuseColor.rgb*=1.+detail*(plated*.05*grain+(1.-plated)*(.33*weave+.16*grain));
    `,
      )
  }
  const body = part('Deagle_Body', polished, (box, pin, profile, section) => {
    // The upper barrel is much narrower than the shoulders of the slide.
    section(
      gold,
      -2.325,
      -0.361,
      [
        [-0.241, -0.139],
        [-0.241, -0.039],
        [-0.101, 0.274],
        [0.101, 0.274],
        [0.241, -0.039],
        [0.241, -0.139],
      ],
      0.014,
    )
    section(
      gold,
      -2.325,
      -1.735,
      [
        [-0.241, -0.04],
        [-0.245, -0.269],
        [-0.175, -0.394],
        [0.175, -0.394],
        [0.245, -0.269],
        [0.241, -0.04],
      ],
      0.013,
    )
    section(
      edge,
      -2.34,
      -2.312,
      [
        [-0.232, -0.257],
        [-0.232, -0.036],
        [-0.096, 0.264],
        [0.096, 0.264],
        [0.232, -0.036],
        [0.232, -0.257],
        [0.168, -0.384],
        [-0.168, -0.384],
      ],
      0.004,
    )
    pin(pale, 0, muzzle.y, -2.344, 0.162, 0.016)
    pin(bronze, 0, muzzle.y, -2.352, 0.135, 0.014)
    pin(black, 0, muzzle.y, muzzle.z, 0.121, 0.007)
    section(
      gold,
      -2.34,
      -0.43,
      [
        [-0.147, 0.249],
        [-0.164, 0.327],
        [-0.116, 0.382],
        [0.116, 0.382],
        [0.164, 0.327],
        [0.147, 0.249],
      ],
      0.009,
    )
    for (let i = 0; i < 7; i++) box(edge, 0, 0.395, -1.92 + 0.214 * i, 0.321, 0.026, 0.162)
    profile(
      black,
      0,
      0.083,
      [
        [-2.24, 0.39],
        [-2.23, 0.494],
        [-2.18, 0.497],
        [-2.07, 0.435],
        [-2.06, 0.39],
      ],
      0.009,
    )
    box(0xe74616, 0, 0.464, -2.077, 0.062, 0.078, 0.017, -0.97)
    box(bronze, 0, 0.012, -0.12, 0.425, 0.207, 0.621)
    pin(pale, 0, 0.158, -0.13, 0.219, 0.637)
    // Underslung rail and curved trigger guard meet the front strap.
    profile(
      edge,
      0,
      0.32,
      [
        [-1.86, -0.391],
        [-1.86, -0.431],
        [-0.746, -0.431],
        [-0.71, -0.392],
      ],
      0.006,
    )
    for (let i = 0; i < 6; i++) box(black, 0, -0.432, -0.79 - 0.173 * i, 0.336, 0.031, 0.072)
    profile(
      gold,
      0,
      0.432,
      [
        [-0.81, -0.392],
        [1.238, -0.33],
        [1.47, -0.415],
        [1.41, -0.45],
        [1.202, -0.448],
        [1.115, -0.501],
        [1.04, -0.641],
        [1.052, -0.874],
        [1.258, -1.79],
        [1.245, -1.854],
        [0.39, -1.84],
        [0.42, -1.53],
        [0.355, -1.07],
        [0.257, -0.954],
        [0.224, -0.765],
        [0.099, -0.482],
        [-0.585, -0.481],
      ],
      0.018,
    )
    profile(
      gold,
      0,
      0.263,
      [
        [-0.713, -0.414],
        [-0.174, -0.46],
        [-0.249, -0.548],
        [-0.284, -0.797],
        [-0.259, -0.913],
        [0.028, -0.916],
        [0.211, -0.861],
        [0.291, -0.795],
        [0.335, -0.956],
        [-0.319, -0.974],
        [-0.391, -0.929],
        [-0.364, -0.824],
        [-0.375, -0.682],
        [-0.427, -0.582],
        [-0.502, -0.519],
      ],
      0.013,
    )
    profile(
      steel,
      0,
      0.132,
      [
        [-0.055, -0.46],
        [0.057, -0.48],
        [0.115, -0.634],
        [0.089, -0.828],
        [0.003, -0.877],
        [0.04, -0.704],
      ],
      0.012,
    )
    profile(
      black,
      0,
      0.525,
      [
        [0.351, -0.457],
        [0.93, -0.387],
        [1.033, -0.701],
        [1.19, -1.516],
        [1.244, -1.725],
        [1.231, -1.804],
        [0.453, -1.825],
        [0.463, -1.58],
        [0.406, -1.181],
        [0.318, -0.86],
      ],
      0.027,
    )
    for (const s of [-1, 1]) {
      profile(
        steel,
        s * 0.263,
        0.026,
        [
          [0.436, -0.627],
          [0.952, -0.603],
          [1.054, -1.23],
          [1.181, -1.685],
          [1.15, -1.77],
          [0.529, -1.787],
          [0.523, -1.56],
          [0.469, -1.145],
          [0.385, -0.843],
        ],
        0.011,
      )
      pin(black, s * 0.279, -1.19, 0.765, 0.122, 0.008, true)
      pin(edge, s * 0.285, -1.19, 0.765, 0.105, 0.008, true)
      pin(steel, s * 0.291, -1.19, 0.765, 0.089, 0.008, true)
      box(gold, s * 0.296, -1.19, 0.765, 0.009, 0.083, 0.083, 0.7854)
      pin(edge, s * 0.242, -0.483, -0.254, 0.061, 0.045, true)
      pin(steel, s * 0.267, -0.483, -0.254, 0.046, 0.01, true)
      pin(steel, s * 0.268, -0.413, 0.274, 0.061, 0.079, true)
      box(black, s * 0.278, -0.449, 0.521, 0.044, 0.122, 0.411)
      for (let i = 0; i < 3; i++)
        box(edge, s * 0.304, -0.49 + 0.034 * i, 0.521, 0.014, 0.014, 0.394)
      pin(black, s * 0.258, -0.84, 0.272, 0.066, 0.052, true)
      pin(edge, s * 0.286, -0.84, 0.272, 0.044, 0.017, true)
    }
  })
  const slide = part('Deagle_Slide', polished, (box, pin, profile, section) => {
    // The lower rail runs nearly the entire length of the gun, sliding
    // under the faceted front. Leave the polished chamber visible above it.
    section(
      gold,
      -1.722,
      0.171,
      [
        [-0.273, -0.039],
        [-0.17, -0.04],
        [-0.16, -0.125],
        [0.16, -0.125],
        [0.17, -0.04],
        [0.273, -0.039],
        [0.273, -0.284],
        [0.215, -0.388],
        [-0.215, -0.388],
        [-0.273, -0.284],
      ],
      0.011,
    )
    section(
      gold,
      0.159,
      1.04,
      [
        [-0.264, -0.38],
        [-0.27, 0.106],
        [-0.136, 0.343],
        [0.136, 0.343],
        [0.27, 0.106],
        [0.264, -0.38],
      ],
      0.018,
    )
    profile(
      gold,
      0,
      0.491,
      [
        [1.001, 0.323],
        [1.089, 0.285],
        [1.202, 0.12],
        [1.247, -0.324],
        [1.191, -0.357],
        [0.992, -0.369],
      ],
      0.017,
    )
    box(black, 0, -0.076, 1.238, 0.238, 0.338, 0.041, 0.092)
    pin(edge, 0, 0.024, 1.267, 0.073, 0.028)
    pin(black, 0, 0.024, 1.287, 0.04, 0.016)
    for (let i = 0; i < 5; i++) box(steel, 0, -0.11 - 0.024 * i, 1.272, 0.192, 0.012, 0.019)
    for (const s of [-1, 1]) {
      profile(
        pale,
        s * 0.284,
        0.015,
        [
          [-1.703, -0.052],
          [0.105, -0.052],
          [0.194, 0.008],
          [0.223, 0.112],
          [0.237, -0.152],
          [-1.693, -0.152],
        ],
        0.005,
      )
      box(bronze, s * 0.281, -0.17, -0.786, 0.007, 0.021, 1.782)
      box(edge, s * 0.278, -0.371, -0.265, 0.009, 0.014, 2.77)
      for (let i = 0; i < 10; i++) {
        const z = 0.259 + i * 0.046
        box(steel, s * 0.284, -0.06, z, 0.015, 0.391, 0.026, 0.073)
        box(pale, s * 0.286, -0.057, z + 0.018, 0.015, 0.38, 0.009, 0.073)
      }
      pin(bronze, s * 0.28, 0.094, 0.96, 0.146, 0.049, true)
      pin(gold, s * 0.307, 0.094, 0.96, 0.112, 0.023, true)
      pin(edge, s * 0.321, 0.094, 0.96, 0.079, 0.011, true)
      profile(
        steel,
        s * 0.317,
        0.041,
        [
          [0.747, 0.216],
          [0.778, 0.209],
          [0.907, 0.069],
          [0.846, 0.008],
          [0.738, 0.118],
        ],
        0.009,
      )
      pin(0xb72818, s * 0.282, -0.023, 0.814, 0.031, 0.025, true)
      box(black, s * 0.127, 0.386, 0.811, 0.129, 0.108, 0.202)
      box(blue, s * 0.119, 0.398, 0.915, 0.051, 0.036, 0.012)
    }
    box(steel, 0, 0.338, 0.81, 0.376, 0.053, 0.195)
    profile(
      edge,
      0,
      0.157,
      [
        [1.19, -0.165],
        [1.393, -0.098],
        [1.454, -0.095],
        [1.517, -0.293],
        [1.488, -0.327],
        [1.229, -0.277],
      ],
      0.014,
    )
    for (let i = 0; i < 6; i++)
      box(black, 0, -0.121 + i * 0.009, 1.287 + 0.023 * i, 0.172, 0.018, 0.011, -0.35)
    for (let i = 0; i < 5; i++)
      box(bronze, 0, -0.14 - 0.036 * i, 1.477 + 0.011 * i, 0.164, 0.019, 0.024, -0.27)
  })
  const mag = part('Deagle_Mag', polished, (box, pin, profile) => {
    box(steel, 0, -1.37, 0.743, 0.35, 1, 0.539, -0.205)
    profile(
      black,
      0,
      0.538,
      [
        [0.359, -1.818],
        [1.262, -1.793],
        [1.281, -1.91],
        [0.346, -1.954],
      ],
      0.019,
    )
    box(edge, 0, -1.941, 0.783, 0.393, 0.036, 0.721, 0.037)
  })
  const root = new T.Group()
  root.name = 'Deagle'
  root.add(body, slide, mag)
  return root
}

export function pistolAction(root, kick, ammo, dip) {
  // The slide locks back on empty and returns when the magazine seats.
  const open =
    ammo === 0
      ? 1
      : T.MathUtils.smoothstep(kick, 0.27, 0.72) * T.MathUtils.smoothstep(1.04 - kick, 0, 0.21)
  root.getObjectByName('Deagle_Slide').position.z = 0.415 * open
  root.getObjectByName('Deagle_Mag').position.set(0, -1.58 * dip, 0.37 * dip)
}

export function pistolKick(pulse) {
  const age = 1 - pulse
  return (
    (0.13 + 0.87 * T.MathUtils.smoothstep(age, 0, 0.251)) *
    T.MathUtils.smoothstep(pulse, 0.04, 0.83)
  )
}
