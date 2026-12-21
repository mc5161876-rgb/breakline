import * as T from './three.js'
import { refinish } from './outfit.js'

import { animatedFinishes as names } from './wardrobe.js'
const tints = [0xec69ff, 0x60deff, 0xffaf39, 0x56faff, 0xbd50ff]
const active = new WeakMap()
const cache = new WeakMap()
const bases = new WeakMap()
const reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
const common = `
uniform vec4 timeFX;
float hash21(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float mist(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);}
float cloud(vec2 p){float s=0.;for(int i=0;i<5;i++){s+=mist(p)*exp2(-float(i+1));p=mat2(1.6,1.2,-1.2,1.6)*p+7.;}return s;}
float lineFX(float x,float w){return 1.-smoothstep(w,w+.009,abs(x));}
`
const start = `{
float t=timeFX.x,shotFX=timeFX.y,charge=timeFX.z,showFX=timeFX.w;
vec3 P=finishPoint;
vec2 q=vec2(-P.z,P.y+P.x*.68);
float x=q.x,y=q.y,h=P.y;
float pulseFX=shotFX+.55*charge+.48*showFX;
float sweepFX=exp(-8.*abs(x-mod(2.8*t,7.)+2.));
vec3 coat=vec3(.012,.018,.038),glowFX=vec3(0.);
float metalFX=.6,roughFX=.28;
`
const dark = `
vec2 uv=q*1.85+vec2(t*.26,t*.08);
float g=cloud(uv+cloud(uv*1.4-t*.21)*2.8);
float a=abs(g-.49);
float veins=exp(-32.*a);
vec3 ink=mix(vec3(.052,.002,.54),vec3(.68,.005,.23),smoothstep(.28,.67,cloud(uv*.83+5.)));
float star=pow(hash21(floor(uv*19.)),29.)*max(0.,1.-length(fract(uv*19.)-.5)*3.);
coat+=ink*.20;
glowFX=ink*(.9*exp(-9.*a)+veins*(1.1+2.*pulseFX))+vec3(.56,.23,1.)*veins*veins+star*4.;
`
const solar = `
float u=x+.8*abs(y+.2);
float d=abs(fract(u*.67)-.5);
float band=abs(y+.17+.17*sin(x*2.));
float trim=max(lineFX(d-.30,.023),lineFX(band-.21,.032));
if(d<.27||band>.26){coat=vec3(.69,.68,.64);metalFX=.16;}
if(trim>.4){coat=vec3(1.,.52,.075);metalFX=.83;roughFX=.19;}
float strip=max(lineFX(band-.12,.017),lineFX(d-.42,.009));
glowFX=ION*strip*(.74+sweepFX*4.+pulseFX*2.);
`
const rain = `
float curl=cloud(q*2.4+vec2(-t*.54,t*.19));
float v=y*6.+curl*5.+sin(x*3.-t)*.6;
float foam=pow(.5+.5*sin(v*2.6),8.);
float blade=abs(fract(x*.8+abs(y+.13)*.66)-.5);
coat+=vec3(.018,.12,.27)*curl+vec3(.25,.44,.52)*foam;
if(blade<.047)coat=vec3(.54,.75,.88);
glowFX=vec3(.025,.67,1.)*(foam*(.4+pulseFX)+lineFX(blade-.072,.009)*(1.+sweepFX*2.));
`
const bell = `
float ribs=abs(fract(x*1.58+.68*sqrt(abs(y+.23)))-.5);
float vapor=cloud(q*3.5+vec2(t*.3,-t*.55));
coat+=vec3(.085,.005,.12)*vapor;
if(ribs<.083)coat=vec3(.19,.13,.22)*(1.-8.*ribs);
float runes=lineFX(ribs-.11,.008)+lineFX(ribs-.385,.015)*lineFX(y+.23,.094);
glowFX=vec3(.35,.008,.87)*(runes*(.4+pulseFX+sweepFX)+pow(vapor,5.)*3.);
`

const end = `
float areaFX=1.-smoothstep(.36,.52,h);
diffuseColor.rgb=mix(diffuseColor.rgb,coat,areaFX);
metalnessFactor=mix(metalnessFactor,metalFX,areaFX);
roughnessFactor=mix(roughnessFactor,roughFX,areaFX);
totalEmissiveRadiance+=glowFX*areaFX;
}`

const films = [
  dark,
  solar.replace('ION', 'vec3(.055,.44,1.)'),
  solar.replace('ION', 'vec3(1.,.34,.012)').replace('u*.67', 'u*.93'),
  rain,
  bell,
]
function coat(base, state) {
  const { i, clock } = state
  const mat = base.clone()
  mat.userData.paint = names[i]
  mat.onBeforeRender = base.onBeforeRender
  mat.customProgramCacheKey = () => base.customProgramCacheKey() + '-reactive-' + i
  mat.onBeforeCompile = (shader, renderer) => {
    base.onBeforeCompile(shader, renderer)
    shader.uniforms.timeFX = clock
    const varying = 'varying vec3 finishPoint;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfinishPoint=position;',
      )
    shader.fragmentShader =
      varying +
      common +
      shader.fragmentShader.replace(
        '#include <lights_physical_fragment>',
        start + films[i] + end + '\n#include <lights_physical_fragment>',
      )
  }
  bases.set(mat, base)
  return mat
}

// Cloning a first-person gun for a remote actor must not clone its local
// buffers, controller, or display pose. The new owner creates its own rig.
class Trim extends T.Group {
  clone() {
    const stub = new T.Group()
    stub.name = 'FinishTrim'
    return stub
  }
}
// Leave cartridges, glass and exposed metal in their original materials.
const unpainted = new Set(['Spas_Shell', 'Tempest_Charge', 'Lever_Mag', 'Belt_Feed'])
export function receivesFinish(o) {
  return o.isMesh && !unpainted.has(o.name) && !/Tinted|Exposed/.test(o.material.name)
}

export function reactivePaint(root, paint) {
  const i = names.indexOf(paint)
  const old = active.get(root)
  if (old?.i === i) return true
  const trim = root.children.find((o) => o.name === 'FinishTrim')
  if (trim) root.remove(trim)
  active.delete(root)
  let state
  if (i >= 0) {
    if (!cache.has(root)) cache.set(root, [])
    state = cache.get(root)[i] ??= {
      i,
      clock: { value: new T.Vector4() },
      materials: new Map(),
    }
    active.set(root, state)
  }
  root.traverse((o) => {
    if (!receivesFinish(o)) return
    if (bases.has(o.material)) o.material = bases.get(o.material)
    if (!state) return
    const base = refinish(o.material, null)
    if (!state.materials.has(base)) state.materials.set(base, coat(base, state))
    o.material = state.materials.get(base)
  })
  return !!state
}

export function animateFinish(root, nowMs, kick = 0, reloadProgress = 1, inspectAmount = 0) {
  const state = active.get(root)
  if (!state) return
  const { rig, parts } = (state.motion ??= build(root.name, state.i))
  if (rig.parent !== root) root.add(rig)
  const t = reduced?.matches ? 0 : nowMs * 0.001
  const charge = reloadProgress > 0 && reloadProgress < 1 ? Math.sin(reloadProgress * Math.PI) : 0
  if (reduced?.matches) kick = inspectAmount = 0
  state.clock.value.set(t, kick, reduced?.matches ? 0 : charge, inspectAmount)
  const intensity = reduced?.matches ? 0 : kick + charge + inspectAmount
  for (const advance of parts) advance(t, intensity, inspectAmount)
}

// Repeated facets share an instanced draw, including the animated motes.
function batch(parent, geometry, material, count) {
  const group = new T.InstancedMesh(geometry, material, count)
  group.frustumCulled = false
  parent.add(group)
  const pose = new T.Object3D()
  return (j, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) => {
    pose.position.set(x, y, z)
    pose.scale.set(sx, sy, sz)
    pose.rotation.set(rx, ry, rz)
    pose.updateMatrix()
    group.setMatrixAt(j, pose.matrix)
    if (j === count - 1) group.instanceMatrix.needsUpdate = true
  }
}
function build(name, i) {
  const rig = new Trim(),
    parts = []
  rig.name = 'FinishTrim'
  const size = { Cove: 0.56, Deagle: 0.62, Swift: 0.85, Surge: 0.93 }[name] ?? 1
  const width =
    {
      Delta: 0.269,
      Ember: 0.29,
      Surge: 0.325,
      Swift: 0.28,
      Spas: 0.32,
      Lever: 0.206,
      Belt: 0.406,
      Ridge: 0.327,
      Quarry: 0.347,
      Cove: 0.225,
      Deagle: 0.238,
      Tempest: 0.34,
    }[name] ?? 0.28
  rig.scale.setScalar(size)
  rig.position.x = 0.28 * size - width
  if (size < 0.7) rig.position.z = -0.46
  const tint = tints[i]
  let lit = new T.MeshBasicMaterial({ color: tint }),
    metal = new T.MeshStandardMaterial({
      color: i === 4 ? 0x706583 : i === 3 ? 0xbbeeff : 0xfcb848,
      metalness: 0.72,
      roughness: 0.23,
    })
  function mesh(geo, mat, x, y, z, parent = rig) {
    let o = new T.Mesh(geo, mat)
    parent.add(o)
    o.position.set(x, y, z)
    return o
  }
  if (i === 1 || i === 2 || i === 4) {
    let dial = new T.Group()
    rig.add(dial)
    dial.position.set(-0.286, -0.046, -0.26)
    dial.rotation.y = -Math.PI / 2
    mesh(
      new T.CylinderGeometry(0.268, 0.268, 0.09, 32),
      new T.MeshStandardMaterial({ color: 0x101526 }),
      0,
      0,
      0,
      dial,
    ).rotation.x = Math.PI / 2
    for (let k = 0; k < 3; k++)
      mesh(
        new T.TorusGeometry(0.251 - 0.054 * k, 0.013, 8, 40),
        k === 1 ? lit : metal,
        0,
        0,
        0.05,
        dial,
      )
    let core = mesh(new T.OctahedronGeometry(0.13), lit, 0, 0, 0.073, dial)

    const tooth = batch(dial, new T.BoxGeometry(0.027, 0.078, 0.034), metal, 12)
    for (let j = 0; j < 12; j++) {
      let a = (j * Math.PI) / 6
      tooth(j, 0.218 * Math.sin(a), 0.218 * Math.cos(a), 0.068, 1, 1, 1, 0, 0, -a)
    }
    parts.push((t, b) => {
      dial.rotation.z = t * (i === 2 ? -1 : 1) + b * 0.62
      core.rotation.y = t * 3
      core.scale.setScalar(0.81 + b * 0.5)
    })
  }
  if (i === 0 || i >= 3) {
    for (let j = 0; j < 3; j++) {
      const geo = new T.BufferGeometry(),
        arr = new Float32Array(97 * 6),
        idx = []
      for (let n = 0; n < 96; n++) {
        let a = n * 2
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
      geo.setIndex(idx)
      geo.setAttribute('position', new T.BufferAttribute(arr, 3))
      let wave = mesh(
        geo,
        new T.MeshBasicMaterial({
          color: j === 0 ? 0xffffff : tint,
          transparent: true,
          opacity: 0.66,
          depthWrite: false,
          side: T.DoubleSide,
          blending: T.AdditiveBlending,
        }),
        0,
        0,
        0,
      )
      wave.frustumCulled = false
      parts.push((t, b) => {
        wave.visible = b > 0.001
        if (!wave.visible) return
        wave.material.opacity = Math.min(0.8, b * 0.76)
        for (let k = 0; k <= 96; k++) {
          let u = k / 96,
            theta = u * (i === 4 ? 4 : 8) + j * 2.094 + t * (i === 4 ? -3 : 4),
            rad = 0.29 + Math.sin(u * 3.14) * (0.22 + 0.31 * b),
            x = rad * Math.cos(theta),
            y = rad * Math.sin(theta),
            z = 1.75 - u * 5.5
          if (i === 4) {
            x = -0.36 - 0.09 * Math.sin(theta)
            y = 0.05 + u * (0.5 + b * 0.48)
            z = 0.72 - j * 0.91 + u * 0.5 + Math.cos(2 * theta) * 0.13
          }
          let w = Math.sin(u * Math.PI) * (j === 0 ? 0.014 : i === 0 ? 0.021 : 0.084) * b
          geo.attributes.position.setXYZ(k * 2, x, y, z)
          geo.attributes.position.setXYZ(k * 2 + 1, x + w, y + w * 0.75, z + 0.4 * w)
        }
        geo.attributes.position.needsUpdate = true
      })
    }

    const mote = batch(rig, new T.OctahedronGeometry(1), lit, 46)
    parts.push((t, b) => {
      for (let j = 0; j < 46; j++) {
        const a = j * 2.4 + t * 2,
          u = (j * 0.618 + t * 0.8) % 1,
          s = (0.009 + 0.018 * Math.sin(u * Math.PI)) * b
        mote(
          j,
          -0.36 + 0.35 * Math.cos(a),
          0.14 + 0.44 * Math.sin(a) + u * b * 0.63,
          1.42 - ((j * 0.731 + t * 0.53) % 1) * 5.1,
          s,
          s * (i === 3 ? 2.7 : 1),
          s,
        )
      }
    })
  }
  const fins = i === 1 || i === 2
  const geometry = fins ? new T.BoxGeometry(0.065, 0.25, 0.092) : new T.OctahedronGeometry(1)
  const solid = fins
    ? metal
    : new T.MeshStandardMaterial({
        color: [0x481192, 0, 0, 0x118fcc, 0x271438][i],
        metalness: 0.54,
        roughness: 0.18,
        emissive: tint,
        emissiveIntensity: 0.18,
      })
  const bright = batch(rig, geometry, lit, fins ? 4 : 6)
  const darkPart = batch(rig, geometry, solid, fins ? 12 : 10)
  parts.push((t, b, show) => {
    let lightIndex = 0,
      solidIndex = 0
    for (let j = 0; j < 16; j++) {
      const a = j * 0.3927,
        z = -1.55 + j * 0.142
      const light = j % (fins ? 4 : 3) === 0,
        place = light ? bright : darkPart,
        index = light ? lightIndex++ : solidIndex++
      if (fins) place(index, -0.28 - 0.093 * b, 0.09 + 0.09 * b, z, 1, 1, 1, 0.46 + b * 0.5)
      else {
        const wave = Math.sin(t * 3 + a * 2)
        place(
          index,
          -0.24 - 0.18 * b - 0.1 * show * wave,
          0.16 + 0.065 * wave + 0.14 * b + 0.13 * show * Math.cos(a + t * 3),
          z + 0.075 * b * wave,
          0.052,
          0.11 + 0.1 * b,
          0.08,
          -0.7,
          t + a,
          0.1 + wave * 0.22,
        )
      }
    }
  })
  return { rig, parts }
}
export function reactiveSample(c, paint) {
  const i = names.indexOf(paint)
  if (i < 0) return false
  const color = '#' + tints[i].toString(16).padStart(6, '0')
  const gradient = c.createLinearGradient(0, 0, 0, 448)
  gradient.addColorStop(0, ['#24054e', '#ffffff', '#ede6d8', '#082856', '#180d2b'][i])
  gradient.addColorStop(0.56, ['#9930ca', '#e2dfde', '#ffffff', '#0a6cb0', '#57317c'][i])
  gradient.addColorStop(1, '#090924')
  c.fillStyle = gradient
  c.fillRect(0, 0, 1280, 448)
  for (let x = -100; x < 1400; x += 195) {
    c.beginPath()
    if (i === 1 || i === 2 || i === 4) {
      c.moveTo(x - 120, 0)
      c.lineTo(x, 224)
      c.lineTo(x - 120, 448)
    } else {
      c.moveTo(0, x)
      c.bezierCurveTo(500, x - 300, 740, x + 300, 1280, x)
    }
    c.strokeStyle = i === 4 ? '#230b39' : '#111934'
    c.lineWidth = 82
    c.stroke()
    c.strokeStyle = i === 1 || i === 2 ? '#dea237' : color
    c.lineWidth = 48
    c.stroke()
    c.strokeStyle = i === 0 ? '#ff369a' : color
    c.lineWidth = 24
    c.stroke()
    c.strokeStyle = '#ffffff'
    c.lineWidth = 6
    c.stroke()
  }
  return true
}
