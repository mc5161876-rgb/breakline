import { etched, fittings } from './blade-art.js'
import { finishGloves } from './glove-finish.js'
import { prepareLagoon, lagoon } from './lagoon.js'
import { contact } from './kit-cavity.js'
import * as T from './three.js'

// The four channels carry mottling, fine relief, sparse scuffs and brush grain.
// Sample in object space so detail stays on the moving meshes.
function surface() {
  let seed = 43402
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const n = 1024
  function field(dim) {
    const data = Float32Array.from({ length: dim * dim }, rand)
    return (x, y) => {
      const X = (x * dim) / n,
        Y = (y * dim) / n,
        i = Math.floor(X),
        j = Math.floor(Y),
        a = X - i,
        b = Y - j
      const u = (i + 1) % dim,
        r = j * dim,
        s = ((j + 1) % dim) * dim
      return (
        (data[r + i] * (1 - a) + data[r + u] * a) * (1 - b) +
        (data[s + i] * (1 - a) + data[s + u] * a) * b
      )
    }
  }
  const [broad, med, tight] = [7, 41, 155].map(field)
  const brush = Float32Array.from({ length: n }, rand)
  const bytes = new Uint8ClampedArray(n * n * 4)
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4
      bytes[i] = 255 * (broad(x, y) * 0.3 + med(x, y) * 0.42 + tight(x, y) * 0.28)
      bytes[i + 1] = 255 * rand()
      bytes[i + 2] = rand() > 0.996 ? rand() * 210 : 0
      bytes[i + 3] = brush[y] * 255
    }
  for (let i = 0; i < 1870; i++) {
    const x = rand() * n,
      y = rand() * n,
      l = 4 + rand() ** 3 * 83,
      a = (rand() - 0.5) * (i % 3 === 0 ? 3 : 0.45)
    for (let u = 0; u < l; u++) {
      const j =
        ((((y + Math.sin(a) * u + n) | 0) % n) * n + (((x + Math.cos(a) * u + n) | 0) % n)) * 4
      bytes[j + 2] = Math.sin((Math.PI * u) / l) * (75 + rand() * 173)
    }
  }
  const tex = new T.DataTexture(new Uint8Array(bytes.buffer), n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.generateMipmaps = true
  tex.anisotropy = 4
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.magFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}

const vary = 'varying vec3 localPos; varying vec3 localNormal;\n'

// The first-person layer shares materials with the other player's prop. Only
// use the projected shadow on the local view, which has a separate depth buffer.
const sunUniforms = `
  uniform bool armLight;
  uniform mat4 armProjection;
  uniform highp sampler2DShadow armDepth;
  uniform vec2 armStep;
  uniform vec4 armPulse;
  uniform vec3 handContact;
  uniform vec3 lensBounds;
  varying float vCavity;
`
const sunMask = `
  // Restrict the cavity term mostly to indirect light. Direct highlights
  // retain their own shadow test and should still sparkle in a recess.
  reflectedLight.indirectDiffuse *= 1.-vCavity;
  reflectedLight.indirectSpecular *= 1.-vCavity*.94;
  reflectedLight.directDiffuse *= 1.-vCavity*.43;
  reflectedLight.directSpecular *= 1.-vCavity*.33;
  if(armLight) {
    vec3 projected = (armProjection * vec4(-vViewPosition,1.)).xyz;
    if(all(greaterThan(projected,vec3(0.))) && all(lessThan(projected,vec3(1.)))) {
      projected.z -= .00032;
      vec2 tap = armStep * .8;
      float day =
          texture(armDepth,projected+vec3(tap.xy,0.))
        + texture(armDepth,projected-vec3(tap.xy,0.))
        + texture(armDepth,projected+vec3(tap.x,-tap.y,0.))
        + texture(armDepth,projected+vec3(-tap.x,tap.y,0.));
      day *= .25;
      reflectedLight.directDiffuse *= mix(.09,1.,day);
      reflectedLight.directSpecular *= mix(.035,1.,day);
      reflectedLight.indirectDiffuse *= mix(.84,1.,day);
      reflectedLight.indirectSpecular *= mix(.68,1.,day);
    }
    // A little local bounce stays visible in shadow. Fall off over the prop
    // instead of flashing the whole screen or relighting the arena.
    if(armPulse.w != 0.) {
      vec3 delta=armPulse.xyz+vViewPosition;
      float d2=max(.001,dot(delta,delta));
      vec3 dir=delta*inversesqrt(d2);
      float energy=abs(armPulse.w)*max(0.,1.-.048*d2)/(.73+d2);
      float facing=max(0.,dot(normal,dir));
      vec3 tint=armPulse.w<0. ? vec3(.035,.49,1.) : vec3(1.,.34,.08);
      vec3 glow=tint*energy*(.055+1.21*facing);
      totalEmissiveRadiance+=glow*(.19+diffuseColor.rgb*1.3);
    }
  }
`

// The wear map stores independent cloud, fibre and scratch fields. Object-space
// projection follows the rest pose even as the glove's finger morphs animate.
const grain = `
  vec3 w=pow(abs(localNormal),vec3(5.));
  w/=max(.001,dot(w,vec3(1.)));
  vec4 grain = texture2D(wear,localPos.zy*.37)*w.x+
    texture2D(wear,localPos.zx*.37)*w.y+
    texture2D(wear,localPos.xy*.37)*w.z;
  float brush=grain.a-.5;
  float fleck=grain.g-.5;
  float patina=grain.r-.5;
  float scrape=grain.b;
  float wearAmount=clamp(1.+patina*.58+fleck*.18,.6,1.4);
  if(armLight) {
    vec3 delta=handContact-localPos;
    float d2=max(.001,dot(delta,delta));
    float facing=clamp(dot(localNormal,delta)*inversesqrt(d2),0.,1.);
    wearAmount*=1.-(1.-smoothstep(.08,.67,d2))*(.33+.36*facing);
  }
  diffuseColor.rgb*=wearAmount;
`
// The material atlas marks bevels with an extra UV repeat. Rolled edges catch
// reflections here, while protected flats retain a deep blue-black satin.
const alloy = `
  float edge=step(1.,vMapUv.x);
  float exposed=edge*smoothstep(-.14,.31,patina+fleck*.21);
  float bare=smoothstep(.095,.61,scrape+max(0.,patina)*.26);
  float polish=clamp(bare*.56+exposed*.26,0.,1.);
  float shade=1.-smoothstep(.08,.26,max(max(diffuseColor.r,diffuseColor.g),diffuseColor.b));
  diffuseColor.rgb*=mix(vec3(1.),vec3(1.04,1.17,1.31),shade);
  diffuseColor.rgb+=shade*vec3(.005,.008,.012);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.39,.43,.48),polish);
  roughnessFactor=clamp(roughnessFactor+patina*.42+fleck*.11+brush*.12-polish*.19-edge*.022,.21,.74);
  metalnessFactor=mix(min(.92,metalnessFactor+.17),.96,polish);
  normal=normalize(normal+vec3(fleck*.032,patina*.056+brush*.029,0.));
`
const walnut = `
  float curve=sin(localPos.z*3.2+localPos.x*6.+patina*.8);
  float rings=(localPos.y+localPos.x*.47)*65.+curve*2.6+patina*1.3;
  float vein=sin(rings)+.4*sin(rings*2.79);
  diffuseColor.rgb*=vec3(1.02,.87,.74)*(1.+.105*vein);
  diffuseColor.rgb+=scrape*vec3(.13,.11,.087);
  roughnessFactor=clamp(roughnessFactor+patina*.37+vein*.026,.32,.68);
`
const trim = `
  diffuseColor.rgb*=vec3(.85,.93,.99);
  diffuseColor.rgb+=scrape*vec3(.052,.047,.042);
  roughnessFactor=clamp(roughnessFactor+patina*.29,.46,.8);
`
// The two discs have different silhouettes. Fit a convex reflection to each
// one, and let the camera angle move the sky band and its small coating glint.
const glass = `
  vec2 p=(localPos.xy-lensBounds.xy)*lensBounds.z;
  float r=dot(p,p);
  vec3 V=normalize(vViewPosition);
  vec3 R=reflect(-V,normal);
  float sky=p.y*.64-p.x*.31+R.y*.39+R.x*.18+r*.08;
  vec3 film=mix(vec3(.006,.012,.021),vec3(.042,.2,.24),smoothstep(-.18,.39,sky));
  film+=vec3(.13,.17,.3)*(1.-smoothstep(.0,.11,abs(sky-.32)));
  film+=vec3(.15,.36,.46)*(1.-smoothstep(.0,.18,length(p-vec2(-.36,.38)-R.xy*.22)));
  film*=1.-.89*smoothstep(.42,1.,r);
  totalEmissiveRadiance+=film*.52;
  roughnessFactor=.27+.14*r;
`
// Use a second frequency on the textiles and fade the stitched ripstop grid at
// distance. Fine strands disappear naturally in the mip pyramid.
const fabric = `
  vec3 w=pow(abs(localNormal),vec3(4.));
  w/=max(.001,dot(w,vec3(1.)));
  vec2 thread=texture2D(wear,localPos.zy*.91).rg*w.x
            + texture2D(wear,localPos.zx*.91).rg*w.y
            + texture2D(wear,localPos.xy*.91).rg*w.z - vec2(.5);
  diffuseColor.rgb *= .86 + dot(thread,vec2(.66,.65));
  normal=normalize(normal+vec3(thread.xy*.113,0.));
  roughnessFactor=clamp(roughnessFactor+.29*thread.r,.42,.93);
`
const ripstop = `
  vec3 loom=localPos*vec3(12.,12.,10.);
  vec3 aa=fwidth(loom);
  vec3 threadLine=(1.-smoothstep(vec3(.03),vec3(.065)+aa*.42,abs(fract(loom)-.5)))*
    (1.-smoothstep(vec3(.26),vec3(.58),aa));
  float grid=dot(threadLine,1.-w);
  diffuseColor.rgb *= 1.-grid*.21;
  roughnessFactor-=grid*.09;
`

export function finish({ props, hands, rival, flint, guestHands }) {
  contact({ props, hands, guestHands })
  prepareLagoon(props.getObjectByName('Karambit'))
  const tex = surface()
  const daylight = {
    matrix: { value: new T.Matrix4() },
    step: { value: new T.Vector2() },
    pulse: { value: new T.Vector4(0, 0, 0, 0) },
    grip: { value: new T.Vector3(16, 16, 16) },
    depth: { value: null },
    active: { value: false },
  }
  const lensBounds = { value: new T.Vector3() }
  const seen = new Set()
  for (const source of [props, hands, rival, flint, guestHands])
    source.traverse((o) => {
      if (!o.isMesh || seen.has(o.material)) return
      const m = o.material
      seen.add(m)
      const body = source === rival || source === flint,
        textile = source !== props,
        lens = m.name.includes('Tinted'),
        metal = /Satin|satin|enamel/.test(m.name)
      // The outfit includes its own normal and roughness maps, including skin.
      if (body && m.normalMap) return
      if (m.name.startsWith('Sleeve')) m.color.setRGB(0.4, 0.54, 0.86)
      if (m.name.includes('Satin alloy')) m.roughness = 0.39
      if (lens) {
        m.opacity = 0.59
        m.depthWrite = false
      }
      let finishCode
      if (m.userData.sweep) finishCode = grain + etched
      else if (m.userData.fittings) finishCode = grain + fittings
      else if (lens) finishCode = glass
      else if (/Skin|Forearm/.test(m.name)) finishCode = 'roughnessFactor=.67;'
      else if (textile) finishCode = fabric + (/Sleeve|shirt/.test(m.name) ? ripstop : '')
      else finishCode = grain + (metal ? alloy : m.name.includes('Walnut') ? walnut : trim)
      const tidal = m.userData.lagoon
      if (tidal) finishCode += lagoon
      m.customProgramCacheKey = () => 'surface-v4-' + (tidal ? 'lagoon-' : '') + m.name
      if (!body)
        m.onBeforeRender = (_, scene, camera, geometry) => {
          daylight.active.value = scene === daylight.scene
          if (lens) {
            if (!geometry.boundingBox) geometry.computeBoundingBox()
            const { min, max } = geometry.boundingBox
            lensBounds.value.set((min.x + max.x) * 0.5, (min.y + max.y) * 0.5, 2 / (max.x - min.x))
          }
        }
      m.onBeforeCompile = (shader) => {
        shader.uniforms.wear = { value: tex }
        shader.vertexShader =
          vary +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nlocalPos=position; localNormal=normal;',
          )
        shader.fragmentShader =
          vary +
          'uniform sampler2D wear;\n' +
          shader.fragmentShader.replace(
            '#include <emissivemap_fragment>',
            '#include <emissivemap_fragment>\n' + finishCode,
          )
        if (m.userData.sweep) {
          shader.uniforms.sweep = { value: m.userData.sweep }
          shader.fragmentShader = 'uniform vec2 sweep;\n' + shader.fragmentShader
        }
        if (tidal) {
          shader.vertexShader =
            'attribute vec2 tideCoord; varying vec2 tideUv;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\ntideUv=tideCoord;',
            )
          shader.fragmentShader = 'varying vec2 tideUv;\n' + shader.fragmentShader
        }
        if (!body) {
          Object.assign(shader.uniforms, {
            lensBounds,
            handContact: daylight.grip,
            armPulse: daylight.pulse,
            armLight: daylight.active,
            armProjection: daylight.matrix,
            armDepth: daylight.depth,
            armStep: daylight.step,
          })
          const cavity = lens ? '0.' : 'kitCavity'
          shader.vertexShader =
            'attribute float kitCavity; varying float vCavity;\n' +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              '#include <begin_vertex>\n vCavity=' + cavity + ';',
            )
          shader.fragmentShader =
            sunUniforms +
            shader.fragmentShader.replace(
              '#include <aomap_fragment>',
              '#include <aomap_fragment>\n' + sunMask,
            )
        }
      }
    })
  finishGloves(hands, guestHands)
  return daylight
}
