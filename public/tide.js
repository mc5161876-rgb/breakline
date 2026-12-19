import * as T from './three.js'
import { seeded } from './land-surface.js'

// Two offshore rectangles in a single draw. The surface sits 35 mm above
// the old flat sea and its painted glints, below both hull and quay edges.
// It has its own texture and material so the map owns disposal as usual.
export function tide(group, inner = 15) {
  const pos = [],
    uv = [],
    index = []
  for (const side of [-1, 1]) {
    const n = uv.length / 2
    for (const x of [inner, 83])
      for (const z of [-82.5, 82.5]) {
        pos.push(side * x, 0.955, side * z)
        uv.push(side * x, side * z)
      }
    index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(index)
  const rand = seeded(912)
  const noise = new T.DataTexture(
    Uint8Array.from({ length: 64 * 64 }, () => rand() * 256),
    64,
    64,
    T.RedFormat,
  )
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.minFilter = T.LinearMipmapLinearFilter
  noise.magFilter = T.LinearFilter
  noise.generateMipmaps = noise.needsUpdate = true
  const material = new T.MeshBasicMaterial({ map: noise })
  const seconds = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.harbourTime = seconds
    shader.fragmentShader =
      'uniform float harbourTime;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', water)
  }
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Harbour water'
  group.add(mesh)
  return (time) => {
    seconds.value = time
  }
}

// vMapUv carries X/Z in metres. The mip chain and derivative cut-off
// suppress subpixel crests at grazing angles. Keep Three's normal fog and
// output colour conversion; these colours are scene-linear.
const water = `
  vec2 p=vMapUv;
  float t=harbourTime;
  vec3 view=normalize(cameraPosition-vec3(p.x,.955,p.y));
  float footprint=length(fwidth(p));
  float detail=1.-smoothstep(.06,.65,footprint);
  float swell=texture2D(map,(p*vec2(.68,.36)+vec2(-.31,.11)*t)/64.).r-.5;
  vec2 q=p+vec2(.33,.24)*swell;
  float chop=texture2D(map,(q*vec2(5.1,1.32)+vec2(-1.2,.27)*t)/64.).r-.5;
  float ripple=texture2D(map,((q+chop*.048)*vec2(12.8,3.65)+vec2(1.65,-.52)*t)/64.).r-.5;
  float wave=sin(dot(q,vec2(3.14,.82))-3.43*t+chop*.87);
  float crossWave=sin(dot(q,vec2(-5.46,1.19))-4.78*t+2.*swell);
  float slope=.44*chop+.36*ripple+.104*wave+.064*crossWave;
  float rough=detail*slope;
  float horizon=pow(clamp(1.-abs(view.y),0.,1.),4.);
  vec3 sea=mix(vec3(.012,.094,.134),vec3(.071,.214,.262),horizon);
  sea*=1.+swell*.24+rough*1.23;
  float sunward=max(0.,dot(view.xz,vec2(.812,-.584)));
  float fleck=smoothstep(.216,.441,slope)*detail;
  sea+=vec3(.81,.88,.84)*fleck*(.32+.44*sunward*sunward);

  // The pilot vessel is moored. Break up its reflection with the same
  // wave field. Small bands of wash stay anchored to the quay and rocks.
  vec2 hull=p-vec2(25.,8.);
  float bow=max(0.,hull.y-3.7);
  vec2 edge=abs(hull)-vec2(1.9-.43*bow,6.6);
  float boat=max(edge.x,edge.y);
  vec2 pier=abs(p-vec2(-23.6,-8.))-vec2(2.35,4.5);
  float shore=min(max(pier.x,pier.y),length(p-vec2(30.,-6.))-5.1);
  float reach=1.-smoothstep(.08,3.45,boat+1.85*rough);
  reach=max(reach,.61*(1.-smoothstep(.2,2.8,shore+rough)));
  sea=mix(sea,vec3(.012,.056,.087),reach*(.8-.36*rough));
  float d=min(boat,shore)+.14*swell+.22*rough;
  float wash=1.-smoothstep(-.05,.77,abs(d));
  sea+=vec3(.14,.24,.23)*wash*smoothstep(.34,.84,.37+chop+.23*sin(d*11.-2.1*t));
  diffuseColor.rgb=sea;
`
