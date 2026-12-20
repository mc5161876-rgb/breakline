import * as T from './three.js'
import { part } from './firearm-parts.js'
import { motion } from './pose.js'

// Barrel centre in glove-rig units. Light, camera and spectator FX use it.
export const tempestMuzzle = { y: 0.12, z: -4.76 }

const ink = 0x090e1b,
  rubber = 0x11192a,
  titanium = 0x293c58,
  steel = 0x587294
const pearl = 0xe3e8ec,
  frost = 0xa9c6da,
  brass = 0xea9e38,
  gold = 0xffdb83
const copper = 0x98451a,
  navy = 0x0f3575,
  white = 0xdcffff
const pi = Math.PI

// Ceramic armour, blue-black knurling and a narrow highlight on bare metal.
// The emitter has its own material so the coils and polish never share a dye.
function chassis(environment) {
  const surface = new T.MeshStandardMaterial({
    vertexColors: true,
    envMap: environment,
    envMapIntensity: 0.71,
    metalness: 0.54,
    roughness: 0.24,
  })
  surface.name = 'Tempest / ceramic'
  surface.onBeforeCompile = (shader) => {
    const coords = 'varying vec3 bodyPoint;\n'
    shader.vertexShader =
      coords +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nbodyPoint=position;',
      )
    shader.fragmentShader =
      coords +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec3 P=bodyPoint;
      float sharp=1.-smoothstep(.007,.027,length(fwidth(P)));
      float grit=fract(sin(dot(floor(P*116.),vec3(11.375,38.18,77.163)))*5424.9)-.5;
      float ridges=sin(258.*P.y+7.*P.z)*sin(119.*P.z-142.*P.y);
      float soft=1.-smoothstep(.016,.046,diffuseColor.b);
      float plated=smoothstep(.04,.24,diffuseColor.r-diffuseColor.b);
      float ceramic=smoothstep(.36,.69,diffuseColor.b);
      float grain=sharp*(.026*grit+soft*.17*ridges);
      normal=normalize(normal+vec3(grain,-grain,.46*grain));
      roughnessFactor=.29+soft*.33-plated*.081+sharp*.096*grit;
      metalnessFactor=.77-.64*soft-.44*ceramic+.14*plated;
      vec3 R=reflect(-normalize(vViewPosition),normal);
      float strip=1.-smoothstep(.014,.11,abs(R.y-.31*R.x+.21*P.y+.22));
      float edge=pow(1.-max(0.,dot(normalize(vViewPosition),normal)),3.);
      vec3 sheen=mix(vec3(.43,.71,1.),vec3(1.,.56,.13),plated);
      totalEmissiveRadiance+=sheen*(.095*edge+.16*strip)*(1.+1.35*plated)*(1.-.9*soft);
      totalEmissiveRadiance+=diffuseColor.rgb*(.10+.17*plated);
      diffuseColor.rgb*=1.+grain*.86;
    `,
      )
  }
  return surface
}

function frame(surface) {
  return part('Tempest_Body', surface, (box, pin, plate, section, add) => {
    // A narrow floating barrel is visible through the gap in the split rails.
    pin(titanium, 0, 0.12, -3, 0.123, 3.28)
    pin(ink, 0, 0.12, -4.451, 0.179, 0.456)
    for (let k = 0; k < 5; k++)
      pin(k === 0 ? brass : steel, 0, 0.12, -4.65 + k * 0.09, 0.185, 0.031)
    pin(brass, 0, 0.12, -4.699, 0.16, 0.047)
    pin(ink, 0, 0.12, -4.74, 0.134, 0.04)
    pin(steel, 0, 0.12, -4.753, 0.097, 0.009)
    pin(ink, 0, 0.12, tempestMuzzle.z, 0.081, 0.007)
    section(
      rubber,
      -3.765,
      1.37,
      [
        [-0.23, -0.36],
        [-0.269, -0.229],
        [-0.24, 0.029],
        [0.24, 0.029],
        [0.269, -0.229],
        [0.23, -0.36],
      ],
      0.018,
    )
    plate(
      ink,
      0,
      0.414,
      [
        [-3.53, -0.28],
        [-3.37, -0.512],
        [-3.21, -0.52],
        [-3.125, -0.424],
        [-1.282, -0.41],
        [-1.047, -0.29],
      ],
      0.019,
    )
    for (let i = 0; i < 11; i++)
      box(titanium, 0, -0.431, -3.12 + 0.159 * i, 0.435, 0.077, 0.088, -0.08)
    // Tapered breech. Cushioned cheek pad slopes down toward the rear gauge.
    section(
      ink,
      -1.832,
      1.37,
      [
        [-0.316, -0.229],
        [-0.316, 0.274],
        [-0.196, 0.426],
        [0.196, 0.426],
        [0.316, 0.274],
        [0.316, -0.229],
      ],
      0.017,
    )
    plate(
      titanium,
      0,
      0.58,
      [
        [-1.895, 0.112],
        [-1.822, 0.342],
        [-1.505, 0.482],
        [0.86, 0.49],
        [1.281, 0.348],
        [1.386, 0.201],
        [1.359, -0.229],
        [-1.822, -0.241],
      ],
      0.024,
    )
    section(
      brass,
      -1.869,
      -1.774,
      [
        [-0.31, -0.113],
        [-0.34, 0.265],
        [-0.184, 0.442],
        [0.184, 0.442],
        [0.34, 0.265],
        [0.31, -0.113],
      ],
      0.01,
    )
    // Trigger guard, grip, insulating ribs and cell well.
    plate(
      rubber,
      0,
      0.434,
      [
        [0.098, -0.29],
        [0.968, -0.31],
        [1.11, -0.5],
        [1.027, -0.773],
        [1.204, -1.618],
        [1.114, -1.754],
        [0.464, -1.748],
        [0.277, -0.621],
      ],
      0.041,
    )
    plate(
      titanium,
      0,
      0.222,
      [
        [-0.411, -0.351],
        [-0.327, -0.787],
        [-0.212, -0.922],
        [0.171, -0.944],
        [0.381, -0.841],
        [0.372, -0.927],
        [0.221, -1.021],
        [-0.272, -1],
        [-0.414, -0.87],
        [-0.55, -0.362],
      ],
      0.014,
    )
    plate(
      brass,
      0,
      0.121,
      [
        [0.017, -0.383],
        [0.112, -0.446],
        [0.124, -0.585],
        [0.007, -0.762],
        [-0.047, -0.777],
        [0.006, -0.628],
        [-0.017, -0.558],
        [-0.111, -0.475],
      ],
      0.012,
    )
    plate(
      ink,
      0,
      0.506,
      [
        [-1.422, -0.256],
        [-0.48, -0.256],
        [-0.451, -0.669],
        [-0.512, -0.779],
        [-1.302, -0.788],
        [-1.468, -0.659],
      ],
      0.029,
    )
    plate(
      brass,
      0,
      0.529,
      [
        [-1.441, -0.632],
        [-0.465, -0.621],
        [-0.46, -0.692],
        [-0.512, -0.73],
        [-1.405, -0.743],
      ],
      0.011,
    )
    for (let i = 0; i < 8; i++)
      box(titanium, 0, -0.733 - 0.124 * i, 0.657 + i * 0.031, 0.49, 0.062, 0.647, -0.04)

    // Side armour interlocks like folded paper around the central turbine.
    // Negative spaces leave the bronze bearing and its radial teeth exposed.
    for (const side of [-1, 1]) {
      const s = side
      plate(
        steel,
        s * 0.268,
        0.066,
        [
          [-3.974, -0.23],
          [-3.515, -0.391],
          [-1.394, -0.391],
          [-1.219, -0.184],
          [-1.326, 0.04],
          [-3.955, 0.045],
        ],
        0.014,
      )
      plate(
        navy,
        s * 0.304,
        0.034,
        [
          [-3.94, -0.219],
          [-3.46, -0.331],
          [-1.55, -0.331],
          [-1.427, -0.077],
          [-3.907, -0.067],
        ],
        0.011,
      )
      for (let i = 0; i < 6; i++) {
        const z = -3.67 + 0.276 * i
        plate(
          ink,
          s * 0.325,
          0.014,
          [
            [z, -0.101],
            [z + 0.145, -0.101],
            [z + 0.27, -0.278],
            [z + 0.132, -0.278],
          ],
          0.005,
        )
      }
      plate(
        pearl,
        s * 0.332,
        0.102,
        [
          [-1.899, 0.343],
          [-1.549, 0.486],
          [-0.512, 0.463],
          [-0.283, 0.265],
          [-0.527, 0.128],
          [-0.849, 0.12],
          [-1.074, -0.136],
          [-1.598, -0.139],
        ],
        0.019,
      )
      plate(
        frost,
        s * 0.321,
        0.083,
        [
          [-1.638, -0.145],
          [-1.108, -0.146],
          [-0.931, 0.039],
          [-0.512, -0.218],
          [-0.663, -0.394],
          [-1.555, -0.388],
        ],
        0.019,
      )
      plate(
        ink,
        s * 0.392,
        0.016,
        [
          [-1.755, 0.348],
          [-1.478, 0.428],
          [-0.951, 0.414],
          [-1.162, 0.211],
          [-1.694, 0.21],
        ],
        0.005,
      )
      for (let i = 0; i < 4; i++) {
        const z = -1.643 + 0.133 * i
        plate(
          brass,
          s * 0.411,
          0.017,
          [
            [z, 0.24],
            [z + 0.039, 0.24],
            [z + 0.124, 0.376],
            [z + 0.086, 0.375],
          ],
          0.004,
        )
      }
      plate(
        gold,
        s * 0.39,
        0.016,
        [
          [-1.717, 0.088],
          [-1.133, 0.088],
          [-1.237, -0.023],
          [-1.619, -0.023],
        ],
        0.005,
      )
      plate(
        pearl,
        s * 0.338,
        0.102,
        [
          [-0.272, 0.3],
          [-0.097, 0.437],
          [0.852, 0.443],
          [1.16, 0.327],
          [1.349, 0.17],
          [1.385, -0.174],
          [1.267, -0.317],
          [0.393, -0.351],
          [0.133, -0.221],
          [0.073, 0.027],
        ],
        0.017,
      )
      plate(
        navy,
        s * 0.396,
        0.023,
        [
          [0.281, 0.334],
          [0.856, 0.348],
          [1.217, 0.166],
          [1.015, 0.057],
          [0.133, 0.068],
        ],
        0.005,
      )
      plate(
        brass,
        s * 0.412,
        0.013,
        [
          [0.186, 0.086],
          [1.032, 0.086],
          [1.124, 0.14],
          [0.55, 0.146],
        ],
        0.005,
      )
      for (let i = 0; i < 4; i++) {
        const z = 0.797 + i * 0.087
        box(titanium, s * 0.399, -0.168, z, 0.031, 0.184, 0.046, 0.52)
      }
      for (const [z, y] of [
        [-1.494, -0.224],
        [-1.823, 0.117],
        [0.35, -0.157],
        [1.221, -0.07],
      ]) {
        pin(ink, s * 0.39, y, z, 0.055, 0.044, true)
        pin(brass, s * 0.414, y, z, 0.034, 0.015, true)
        box(rubber, s * 0.423, y, z, 0.008, 0.015, 0.052, 0.73)
      }
      pin(titanium, s * 0.327, 0.056, -0.322, 0.438, 0.105, true)
      pin(copper, s * 0.396, 0.056, -0.322, 0.391, 0.071, true)
      pin(brass, s * 0.439, 0.056, -0.322, 0.358, 0.051, true)
      pin(navy, s * 0.471, 0.056, -0.322, 0.306, 0.018, true)
      add(new T.TorusGeometry(0.325, 0.021, 7, 32).rotateY(pi / 2), gold, s * 0.476, 0.056, -0.322)
      for (let i = 0; i < 12; i++) {
        const a = (i * pi) / 6
        box(
          ink,
          s * 0.439,
          0.056 + Math.cos(a) * 0.384,
          -0.322 + Math.sin(a) * 0.384,
          0.02,
          0.088,
          0.038,
          a,
        )
      }
      // Three peaked crown, depicted on both faces and on the rear sight.
      plate(
        gold,
        s * 0.499,
        0.031,
        [
          [-0.541, 0.184],
          [-0.402, 0.093],
          [-0.322, 0.274],
          [-0.242, 0.093],
          [-0.103, 0.184],
          [-0.185, -0.012],
          [-0.459, -0.012],
        ],
        0.007,
      )
      plate(
        brass,
        s * 0.504,
        0.022,
        [
          [-0.465, -0.049],
          [-0.179, -0.049],
          [-0.189, -0.094],
          [-0.455, -0.094],
        ],
        0.005,
      )
      box(ink, s * 0.524, 0.047, -0.322, 0.011, 0.074, 0.074, pi / 4)
    }

    // Open sight bridge. The negative aperture frames the illuminated bead.
    box(rubber, 0, 0.48, -0.32, 0.492, 0.097, 2.189)
    for (let i = 0; i < 10; i++) box(steel, 0, 0.524, -1.407 + 0.148 * i, 0.415, 0.063, 0.077)
    for (const side of [-1, 1]) {
      const s = side
      plate(
        titanium,
        s * 0.252,
        0.098,
        [
          [0.021, 0.451],
          [0.107, 0.785],
          [0.27, 0.917],
          [0.396, 0.886],
          [0.747, 0.462],
        ],
        0.017,
      )
      plate(
        brass,
        s * 0.311,
        0.018,
        [
          [0.152, 0.724],
          [0.294, 0.862],
          [0.571, 0.529],
          [0.438, 0.532],
        ],
        0.007,
      )
      plate(
        navy,
        s * 0.327,
        0.018,
        [
          [0.176, 0.73],
          [0.304, 0.815],
          [0.458, 0.588],
          [0.381, 0.584],
        ],
        0.006,
      )
      box(brass, s * 0.189, 0.634, 0.5, 0.041, 0.192, 0.041)
    }
    box(steel, 0, 0.465, 0.368, 0.689, 0.109, 0.725)
    box(titanium, 0, 0.899, 0.265, 0.55, 0.074, 0.173)
    box(brass, 0, 0.932, 0.255, 0.31, 0.03, 0.166)
    box(rubber, 0, 0.497, 0.995, 0.431, 0.068, 0.375)
    // Framed charge readout and rear bumper.
    section(
      ink,
      1.341,
      1.495,
      [
        [-0.322, -0.228],
        [-0.322, 0.218],
        [-0.225, 0.325],
        [0.225, 0.325],
        [0.322, 0.218],
        [0.322, -0.228],
      ],
      0.013,
    )
    section(
      brass,
      1.484,
      1.531,
      [
        [-0.269, -0.147],
        [-0.269, 0.157],
        [-0.183, 0.231],
        [0.183, 0.231],
        [0.269, 0.157],
        [0.269, -0.147],
      ],
      0.008,
    )
    box(ink, 0, 0.038, 1.534, 0.498, 0.313, 0.034)
    box(rubber, 0, -0.286, 1.447, 0.649, 0.172, 0.245)
    for (const s of [-1, 1]) box(steel, 0.287 * s, 0.013, 1.506, 0.027, 0.226, 0.107)
  })
}

function cell(surface) {
  return part('Tempest_Mag', surface, (box, pin, plate) => {
    plate(
      titanium,
      0,
      0.419,
      [
        [-1.339, -0.504],
        [-0.536, -0.504],
        [-0.611, -1.243],
        [-0.853, -1.875],
        [-1.674, -1.848],
        [-1.423, -1.173],
      ],
      0.026,
    )
    for (const s of [-1, 1]) {
      plate(
        ink,
        s * 0.216,
        0.04,
        [
          [-1.271, -0.736],
          [-0.671, -0.73],
          [-0.743, -1.223],
          [-0.95, -1.815],
          [-1.547, -1.797],
          [-1.365, -1.159],
        ],
        0.013,
      )
      for (let i = 0; i < 3; i++) {
        const z = -1.248 + i * 0.178
        plate(
          i === 2 ? brass : steel,
          s * 0.245,
          0.035,
          [
            [z, -0.853],
            [z + 0.089, -0.851],
            [z + 0.045, -1.208],
            [z - 0.109, -1.704],
            [z - 0.214, -1.704],
            [z - 0.046, -1.218],
          ],
          0.006,
        )
      }
      pin(brass, s * 0.235, -1.738, -1.496, 0.037, 0.047, true)
    }
    box(ink, 0, -1.873, -1.288, 0.533, 0.169, 0.93)
    box(brass, 0, -1.924, -1.294, 0.537, 0.035, 0.932)
  })
}

function rail(surface, side) {
  const x = side * 0.224
  return part(
    'Tempest_' + (side < 0 ? 'Port' : 'Starboard'),
    surface,
    (box, pin, plate, section, add) => {
      pin(ink, x, 0.273, -3.025, 0.133, 2.802)
      // Continuous copper windings, each with a different handedness.
      const path = []
      for (let n = 0; n <= 70; n++) {
        const a = (side * 2 * pi * n) / 10
        path.push(new T.Vector3(0.145 * Math.sin(a), 0.145 * Math.cos(a), -4.126 + n * 0.02891))
      }
      const coil = new T.TubeGeometry(new T.CatmullRomCurve3(path), 98, 0.023, 6, false)
      add(coil, brass, x, 0.273, 0)
      for (const [z, length] of [
        [-4.268, 0.362],
        [-1.849, 0.48],
        [-3.089, 0.13],
      ]) {
        pin(titanium, x, 0.273, z, 0.198, length)
        for (const sign of [-1, 1])
          pin(sign > 0 ? gold : frost, x, 0.273, z + sign * (length * 0.5 - 0.019), 0.204, 0.041)
      }
      // Forward prongs and stepped side shells clamp around the winding.
      pin(ink, x, 0.273, -4.516, 0.16, 0.125)
      pin(brass, x, 0.273, -4.589, 0.121, 0.051)
      pin(ink, x, 0.273, -4.621, 0.085, 0.031)
      for (const z of [-4.245, -3.111, -2.021]) {
        plate(
          pearl,
          x,
          0.294,
          [
            [z - 0.287, 0.341],
            [z - 0.149, 0.506],
            [z + 0.145, 0.516],
            [z + 0.25, 0.462],
            [z + 0.29, 0.299],
            [z + 0.191, 0.343],
            [z - 0.175, 0.333],
          ],
          0.018,
        )
        plate(
          navy,
          x + side * 0.154,
          0.017,
          [
            [z - 0.175, 0.375],
            [z - 0.09, 0.468],
            [z + 0.185, 0.466],
            [z + 0.223, 0.387],
          ],
          0.005,
        )
        box(brass, x, 0.525, z, 0.131, 0.026, 0.216)
      }
      box(titanium, x, 0.394, -3.025, 0.084, 0.068, 2.461)
    },
  )
}

// One compact emitter pass includes the powered filaments, crest gem,
// sight bead and a real two-digit count on the angled rear of the carbine.
function current() {
  const material = new T.ShaderMaterial({
    uniforms: { pulse: { value: new T.Vector4() }, cells: { value: 24 } },
    toneMapped: false,
    vertexShader: `
      varying vec3 local;
      void main(){
        local=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
    fragmentShader: `
      varying vec3 local;
      uniform vec4 pulse;
      uniform float cells;
      float segment(vec2 p,vec2 size){
        vec2 d=abs(p)-size;
        return 1.-smoothstep(.001,.014,max(d.x,d.y));
      }
      float number(vec2 p,int digit) {
        int bits=digit==0?63:digit==1?6:digit==2?91:digit==3?79:digit==4?102:
          digit==5?109:digit==6?125:digit==7?7:digit==8?127:111;
        float n=0.;
        for(int i=0;i<7;i++){
          if((bits&(1<<i))==0)continue;
          if(i==0||i==3||i==6){
            float y=i==0?.081:i==3?-.081:0.;
            n+=segment(p-vec2(0.,y),vec2(.036,.006));
          }else{
            float x=i<3?.043:-.043;
            float y=i==1||i==5?.04:-.04;
            n+=segment(p-vec2(x,y),vec2(.007,.027));
          }
        }
        return min(1.,n);
      }
      void main(){
        float readiness=pulse.x,charge=pulse.y,shot=pulse.z,side=pulse.w;
        vec3 blue=vec3(.016,.49,1.);
        vec3 hot=vec3(.56,1.,1.);
        vec3 light;
        if(local.z>1.54){
          vec2 p=local.xy-vec2(0.,.036);
          int count=int(cells);
          float digits=number(p-vec2(.069,0.),count%10)+number(p+vec2(.069,0.),count/10);
          float mark=step(.163,abs(p.x))*step(abs(p.y),.095)*step(.3,fract(p.y*21.+.25));
          float inUse=step((p.y+.096)*5.,cells/24.);
          vec3 display=cells>4.?hot:vec3(1.,.33,.05);
          light=vec3(.004,.011,.023)+display*(digits+mark*(.11+.75*inUse));
        }else{
          float wave=fract(-local.z*.511+local.x*.53-charge);
          float trail=smoothstep(.38,.98,wave);
          float lane=step(0.,local.x*side);
          float gain=readiness*(.34+.66*trail)+shot*(.15+1.1*lane);
          if(local.z>-1.5)gain=.9+.38*shot;
          light=mix(blue*.34,hot,min(1.,gain*gain))+blue*gain;
        }
        gl_FragColor=vec4(light,1.);
        #include <colorspace_fragment>
      }
    `,
  })
  const lights = part('Tempest_Charge', material, (box, pin) => {
    for (const s of [-1, 1]) {
      box(s < 0 ? gold : white, s * 0.482, 0.056, -0.322, 0.099, 0.047, 0.047, pi / 4)
      box(white, s * 0.342, -0.216, -2.012, 0.017, 0.047, 0.573)
      box(white, s * 0.189, 0.696, 0.525, 0.039, 0.049, 0.017)
      box(white, s * 0.388, 0.166, -1.356, 0.03, 0.039, 0.363)
      for (let i = 0; i < 12; i++) {
        const z = -4.321 + i * 0.21
        box(white, s * 0.058, 0.31, z, 0.038, 0.066, 0.169)
        box(white, s * 0.375, 0.29, z, 0.047, 0.077, 0.121, -0.29)
      }
      pin(white, s * 0.224, 0.273, -4.637, 0.067, 0.012)
    }
    box(white, 0, 0.036, 1.554, 0.441, 0.249, 0.009)
    box(white, 0, 0.674, 0.328, 0.026, 0.026, 0.036)
  })
  lights.castShadow = lights.receiveShadow = false
  return lights
}

// Share all buffers and the material for solid parts. Each actor controls
// its own uniform state, including when replay borrows the foreground.
export function tempestFactory(environment) {
  const metal = chassis(environment)
  const master = new T.Group()
  master.name = 'Tempest'
  master.add(frame(metal), cell(metal), rail(metal, -1), rail(metal, 1), current())
  return () => {
    const root = master.clone()
    const lamps = root.getObjectByName('Tempest_Charge')
    lamps.material = lamps.material.clone()
    return root
  }
}

export function tempestAction(root, now, kick = 0, progress = 1, ammo = 24, shot = 0, inspect = 0) {
  const { lift, reach, dip, settle } = motion(progress)
  const smooth = T.MathUtils.smoothstep
  const side = shot % 2 === 0 ? -1 : 1
  const recoil = smooth(kick, 0.055, 0.73) * (0.17 + 0.83 * smooth(1 - kick, 0, 0.173))
  const open = lift * (1 - smooth(progress, 0.656, 0.817)) + 0.78 * inspect
  const latch = smooth(progress, 0.641, 0.694) - smooth(progress, 0.696, 0.832)
  for (const s of [-1, 1]) {
    const rail = root.getObjectByName(s < 0 ? 'Tempest_Port' : 'Tempest_Starboard')
    const vent = s === side ? recoil : 0
    rail.position.set(s * (0.104 * open + 0.019 * vent), 0.147 * open, 0.168 * vent + 0.067 * latch)
    rail.rotation.z = s * (0.158 * open + 0.018 * vent)
  }
  const mag = root.getObjectByName('Tempest_Mag')
  mag.position.set(-0.47 * dip, -1.72 * dip, 0.417 * dip)
  mag.rotation.set(-0.154 * dip, 0.29 * dip, -0.143 * dip)
  const uniforms = root.getObjectByName('Tempest_Charge').material.uniforms
  const ready =
    ammo === 0 && progress >= 1 ? 0.18 : 1 - reach + 0.95 * smooth(progress, 0.68, 0.775) * reach
  uniforms.pulse.value.set(
    ready,
    now * 0.00145 + inspect * 0.365 + lift * 0.73 + kick * 0.33,
    kick,
    side,
  )
  const inserted = progress >= 0.675 && progress < 1
  uniforms.cells.value = inserted ? 24 : dip > 0.65 ? 0 : ammo
  return { lift, reach, dip, settle, recoil, latch }
}
