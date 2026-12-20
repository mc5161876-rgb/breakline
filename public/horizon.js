import { assetUrl } from './asset-url.js'
import * as T from './three.js'
import { seeded } from './land-surface.js'

// The optical atlas was integrated offline in art/clouds.cpp. The horizon,
// haze, sun direction and final light are evaluated in the running game.
const atlas =
  typeof window === 'undefined'
    ? null
    : await new T.TextureLoader().loadAsync(assetUrl('./clouds.png')).catch(() => null)

function sky(group, sun, alpine, market, time, desert, garden, winter, rig) {
  const map = atlas?.clone() ?? new T.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1)
  map.wrapS = T.RepeatWrapping
  map.needsUpdate = true
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: {
      field: { value: map },
      winter: { value: winter },
      offshore: { value: rig },
      time,
      source: { value: sun.position.clone().normalize() },
      horizon: {
        value: new T.Color(
          rig
            ? 0xdcefff
            : desert
              ? 0xffb06e
              : garden
                ? 0xdff5d4
                : market
                  ? 0xffe2bb
                  : alpine
                    ? 0xe0f1ff
                    : 0xfff1d7,
        ),
      },
      zenith: {
        value: new T.Color(
          rig
            ? 0x1966a4
            : desert
              ? 0x664658
              : garden
                ? 0x1782a1
                : market
                  ? 0x308fbe
                  : alpine
                    ? 0x175b9c
                    : 0x105798,
        ),
      },
      warmth: { value: rig ? 0.27 : desert ? 1 : market ? 0.96 : alpine ? 0.16 : 0.54 },
      clouds: { value: rig ? 0.6 : market ? 0.35 : alpine ? 0.63 : 0.88 },
    },
    vertexShader: `
    varying vec2 coords;
    varying vec3 direction;
    void main(){
      coords=vec2(uv.x,1.-(1.-uv.y)*${rig ? 1.75 : 1.125});
      direction=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      gl_Position=clip.xyww;
    }`,
    fragmentShader: `
    uniform sampler2D field;
    uniform bool winter,offshore;
    uniform vec3 horizon,zenith,source;
    uniform float time,clouds,warmth;
    varying vec2 coords;
    varying vec3 direction;
    void main(){
      vec3 ray=normalize(direction);
      float t=max(ray.y,0.);
      float cosine=max(0.,dot(source,ray));
      vec3 solar=mix(vec3(1.,.98,.95),vec3(1.,.75,.44),warmth);
      vec3 sky=mix(zenith,horizon,exp(-6.35*t));
      sky+=vec3(.015,.084,.14)*smoothstep(.01,.34,t)*(1.-t);
      vec3 wisps=texture2D(field,vec2(coords.x+time*.00052,coords.y)).rgb;
      float layer=pow(wisps.r,1.85)*clouds*(1.-smoothstep(.88,1.,t));
      sky=mix(sky,vec3(.93,.96,1.),wisps.b*.23*clouds);
      vec3 shade=mix(vec3(.38,.5,.67),vec3(1.,.98,.92),smoothstep(.03,.74,wisps.g));
      shade=mix(shade,horizon,.38*exp(-3.*t));
      sky=mix(sky,shade,layer);
      float halo=.26*pow(cosine,4.)+.45*pow(cosine,32.)+1.1*pow(cosine,340.);
      sky+=solar*(1.-.46*layer)*halo;
      sky+=vec3(1.)*smoothstep(.99981,.99994,cosine);
      if(warmth>.99 && !winter){
        sky=mix(sky,vec3(.74,.61,.44),.52*exp(-1.5*t));
      }
      if(winter) {
        // Dusk. A ribbon of aurora sweeps above the ridge, behind the clouds.
        float u=atan(ray.x,ray.z);
        float band=.58+.13*sin(u*4.+time*.027)+.059*sin(u*9.+time*.05);
        float curtain=exp(-abs(t-band)*10.)*smoothstep(.25,.67,t);
        float silk=.68+.14*sin(37.*u+4.*t)+.09*sin(u*91.+8.*t);
        sky=mix(vec3(.009,.021,.085),vec3(.33,.29,.46),exp(-4.5*t));
        sky+=vec3(.018,.18,.16)*curtain*silk;
        vec2 star=ray.xz*258.;
        float h=fract(sin(dot(floor(star),vec2(41.3,73.1)))*16351.);
        float radius=length(fract(star)-.5);
        sky+=.75*step(.989,h)*(1.-smoothstep(0.,.22,radius))*smoothstep(.25,.6,t);
        sky=mix(sky,vec3(.23,.22,.35),.63*layer);
        float moon=max(0.,dot(ray,normalize(vec3(.48,.74,-.8))));
        sky+=vec3(.72,.84,1.)*(.32*pow(moon,120.)+smoothstep(.9991,.9993,moon));
      }
      if(offshore && ray.y < .009) {
        // Continue the distant water below the horizon beyond the near mesh.
        vec3 ocean=mix(vec3(.154,.217,.3),vec3(.036,.057,.095),smoothstep(.01,.35,-ray.y));
        sky=mix(ocean,sky,smoothstep(-.012,.009,ray.y));
      }
      gl_FragColor=vec4(sky,1.);
      #include <colorspace_fragment>
    }`,
  })
  mat.map = map
  const dome = new T.Mesh(
    new T.SphereGeometry(125, 128, 48, 0, Math.PI * 2, 0, Math.PI * (rig ? 0.875 : 0.5625)),
    mat,
  )
  dome.frustumCulled = false
  dome.renderOrder = 100
  dome.name = 'Sky'
  group.add(dome)
}

const tau = 2 * Math.PI
function mountains(group, alpine, market) {
  const random = seeded(81291)
  const values = Float32Array.from({ length: 8192 }, random)
  const mix = (a, b, t) => a + (b - a) * t * t * (3 - 2 * t)
  function noise(x, y) {
    const u = Math.floor(x),
      v = Math.floor(y)
    const idx = u + 127 * v
    const row = (i) => mix(values[i & 8191], values[(i + 1) & 8191], x - u)
    return mix(row(idx), row(idx + 127), y - v)
  }
  const pos = [],
    uv = [],
    color = [],
    index = []
  const v = new T.Color()
  const n = alpine ? 800 : 288,
    rows = alpine ? 30 : 10
  for (let layer = 0; layer < 2; layer++) {
    const start = pos.length / 3
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n,
        dx = Math.cos(a),
        dz = Math.sin(a)
      const crest =
        (alpine ? 1 : market ? 0.58 : 0.33) *
        (layer ? 1 : 0.49) *
        (26 +
          12 * Math.sin(5 * a + layer) +
          9 * Math.cos(9 * a + layer) +
          6 * Math.sin(17 * a) +
          3 * Math.sin(31 * a))
      for (let j = 0; j <= rows; j++) {
        const f = j / rows
        const r = 40 + layer * 28 + f * (layer ? 39 : 26) + Math.sin(a * 24 + f * 1.5) * 2
        let x = dx * r,
          z = dz * r
        const warp = 5 * noise(x * 0.072, z * 0.07)
        let detail = 0,
          weight = 1
        for (let k = 0.078; k < 2.6; k *= 2.13) {
          const ridge = 1 - Math.abs(2 * noise((x + warp) * k, z * k) - 1)
          detail += weight * (ridge - 0.48)
          weight *= 0.52
        }
        let y =
          f * (crest + detail * (alpine ? 15 : 4)) - 3 + (alpine ? 3 : 1) * Math.sin(f * Math.PI)
        if (!alpine && !market) y *= Math.min(1, Math.max(0, (Math.abs(dz) - 0.3) * 6))
        pos.push(x, y, z)
        uv.push(x / 5, z / 5)
        const snow = alpine
          ? T.MathUtils.smoothstep(y + detail * 6 + 2 * random(), layer ? 10 : 8, layer ? 15 : 11)
          : 0
        v.set(market ? 0x758264 : alpine ? 0x344b5c : 0x405965)
        v.lerp(new T.Color(0xe9f4ff), snow)
        v.multiplyScalar(0.83 + noise(x, z) * 0.26)
        color.push(v.r, v.g, v.b)
        if (j === rows || (!alpine && !market && Math.abs(dz) < 0.31)) continue
        const o = start + i * (rows + 1) + j,
          p = start + ((i + 1) % n) * (rows + 1) + j
        index.push(o, p, o + 1, o + 1, p, p + 1)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const rock = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })
  rock.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    float cliff=smoothstep(.22,.72,abs((vec4(normalize(vNormal),0.)*viewMatrix).y));
    diffuseColor.rgb *= .56+.44*cliff;
  `,
    )
  }
  const range = new T.Mesh(geo, rock)
  range.name = 'Ridgeline'
  group.add(range)
}
export function horizon(group, map, sun, hemi) {
  const scene = group.parent
  const winter = map.id === 'noel'
  const alpine = winter || map.id === 'highline' || map.id === 'summit',
    market = map.id === 'mercato'
  const yacht = map.id === 'solstice',
    cargo = map.id === 'freighter',
    rig = map.id === 'oilrig'
  const desert = map.id === 'flare' || yacht,
    garden = map.id === 'canopy'
  scene.background = new T.Color(
    desert ? 0xffc18e : garden ? 0xd5e8ce : market ? 0xffe4c6 : alpine ? 0xc1d8e9 : 0xd3e3ec,
  )
  scene.fog = new T.Fog(
    scene.background,
    market ? 10 : alpine ? 16 : 13,
    map.id === 'breakwater' ? 158 : alpine ? 169 : market ? 95 : 108,
  )
  sun.position.set(...(market ? [-33, 27, 16] : alpine ? [-33, 24, 18] : [-25, 34, 18]))
  sun.color.set(market ? 0xffd599 : alpine ? 0xffefd1 : 0xffeccb)
  sun.intensity = market ? 3.68 : alpine ? 3.18 : 3.04
  sun.shadow.radius = 1.5
  const r =
    map.depth > 48
      ? Math.ceil(Math.hypot(map.width, map.depth) / 2) + 1
      : alpine
        ? 32
        : market
          ? 22
          : 26
  Object.assign(sun.shadow.camera, { left: -r, right: r, bottom: -r, top: r, near: 0.2, far: 96 })
  sun.shadow.camera.updateProjectionMatrix()
  hemi.color.set(alpine ? 0xb7d9ff : market ? 0xfff2e6 : 0xc0e0ff)
  hemi.groundColor.set(market ? 0xffc795 : alpine ? 0xb3cce9 : 0xe5cfb6)
  hemi.intensity = market ? 1.52 : alpine ? 1.62 : 1.58
  if (desert || garden) {
    sun.position.set(...(desert ? [-32, 21, -25] : [17, 39, 12]))
    sun.color.set(desert ? 0xffc085 : 0xfff3d0)
    hemi.groundColor.set(desert ? 0xf4a16b : 0xa5bd87)
    hemi.color.set(desert ? 0xe4ceca : 0xd4fcff)
    hemi.intensity = desert ? 1.46 : 1.75
    scene.fog.far = desert ? 77 : 90
  }
  if (map.terrain) {
    scene.fog.far = 184
    sun.position.set(-36, 33, -22)
    sun.color.set(0xffe1b7)
    hemi.groundColor.set(0xb6ae88)
  } else if (map.interior) {
    scene.fog.far = 144
    hemi.intensity = 2.15
    hemi.groundColor.set(0xc3b59e)
    hemi.color.set(0xfff1df)
  }
  if (map.id === 'hollow' || map.id === 'blackout') {
    const manor = map.id === 'hollow'
    scene.fog.color.set(manor ? 0x172442 : 0x143337)
    scene.fog.near = 3
    scene.fog.far = manor ? 29 : 38
    sun.color.set(manor ? 0xc0d8ff : 0xbce9f0)
    sun.intensity = 0.42
    hemi.color.set(manor ? 0x98bffd : 0x9fd7db)
    hemi.groundColor.set(manor ? 0xb5968c : 0x879191)
    hemi.intensity = manor ? 0.86 : 0.74
  }
  if (map.id === 'flare') {
    sun.position.set(-30, 26, 28)
    sun.color.set(0xffebbe)
    hemi.color.set(0xe9ebfa)
    hemi.groundColor.set(0xffd394)
    hemi.intensity = 1.98
    scene.fog.color.set(0xd0b692)
    scene.fog.near = 4
    scene.fog.far = 56
  }
  if (rig) {
    sun.position.set(-32, 32, 24)
    sun.color.set(0xffeed9)
    sun.intensity = 3.54
    hemi.intensity = 2.28
    hemi.color.set(0xd9efff)
    hemi.groundColor.set(0xd5d9d9)
    scene.fog.color.set(0xc2d6d9)
    scene.fog.near = 31
    scene.fog.far = 235
  }
  if (yacht || cargo) {
    sun.position.set(...(yacht ? [-34, 15, -22] : [-33, 29, -18]))
    sun.color.set(yacht ? 0xffcf99 : 0xfff0d4)
    sun.intensity = yacht ? 2.96 : 2.83
    scene.fog.color.set(yacht ? 0xffc197 : 0xb6d7ec)
    scene.fog.far = 108
    hemi.color.set(yacht ? 0xffe4d9 : 0xc2daeb)
    hemi.groundColor.set(0x9aafc4)
  }
  const time = { value: 0 }
  if (winter) {
    sun.color.set(0xbad6ff)
    sun.intensity = 1.36
    hemi.color.set(0xb9caff)
    hemi.groundColor.set(0xc1c3e3)
    hemi.intensity = 1.26
    scene.fog.color.set(0x7887b1)
    scene.fog.near = 10
    scene.fog.far = 95
  }
  sky(group, sun, alpine, market, time, desert, garden, winter, rig)
  if (!yacht && !cargo && !rig) mountains(group, alpine, market || garden || !!map.terrain)
  return time
}
