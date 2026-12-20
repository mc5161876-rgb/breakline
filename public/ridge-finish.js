import { assetUrl } from './asset-url.js'
import * as T from './three.js'
import { canvas, texture } from './land-surface.js'

// Live play can draw the fallback surface immediately. A still capture
// gets a single frame, so let it wait for the actual image upload first.
const loading = new Set()
export function ridgeImagesReady() {
  return Promise.all(
    Array.from(
      loading,
      (img) =>
        new Promise((resolve, reject) => {
          img.addEventListener('load', resolve, { once: true })
          img.addEventListener('error', () => reject(new Error('Missing ' + img.src)), {
            once: true,
          })
        }),
    ),
  )
}

// Keep a valid texture while the local photo decodes, including offline,
// reduced-motion and test renderers. No external requests during play.
export function ridgeMap(type) {
  const c = canvas(4)
  c.fillStyle = { grass: '#534e27', trail: '#92836a', granite: '#86705d' }[type]
  c.fillRect(0, 0, 4, 4)
  const tex = texture(c)
  tex.name = 'ridge-' + type
  if (typeof Image !== 'undefined') {
    const img = new Image()
    loading.add(img)
    img.decoding = 'async'
    img.onload = () => {
      // WebGL2 allocated immutable 4 × 4 storage if play began before
      // decoding finished. Reallocate on the next upload while keeping
      // the same texture referenced by all shared materials.
      tex.dispose()
      tex.image = img
      tex.needsUpdate = true
      loading.delete(img)
    }
    img.onerror = () => loading.delete(img)
    img.src = assetUrl('./' + tex.name + '.jpg')
  }
  return tex
}

// Batches are already in world metres. Sampling two frequencies at an
// angle avoids a repeating square along a hillside or a run of rock.
const common = `
  varying vec3 ridgePoint;
  varying vec3 ridgeAxis;
  float valueOf(vec3 rgb) {return dot(rgb,vec3(.28,.57,.15));}
`
const ground = `
  vec2 p = ridgePoint.xz;
  vec2 skew = mat2(.8,.6,-.6,.8)*p;
  vec3 fine = texture2D(map,p/3.15).rgb;
  vec3 bank = texture2D(grassMap,skew/14.).rgb;
  vec3 broad = texture2D(map,skew/8.2).rgb;
  float fleck = valueOf(fine);
  float moss = valueOf(bank);
  float extent = vColor.r + clamp((moss-.072)*1.8,-.16,.24)
    + clamp((.21-valueOf(broad))*.93,-.19,.16) + (.2-fleck)*.32;
  float coverage = smoothstep(.17,.83,extent);
  vec3 soil = mix(fine,broad,.30)*vec3(1.24,1.16,1.08);
  vec3 greens = bank*vec3(1.3,1.95,1.44) + vec3(.037,.052,.021);
  greens *= clamp(.62+fleck*1.85,.61,1.52)*mix(vec3(.78,.96,.94),vec3(1.25,1.03,.9),vColor.b);
  vec3 rawColor = mix(soil,greens,coverage);
  diffuseColor.rgb *= rawColor * vColor.g;
  float relief = clamp(fleck,.04,.42)*.45 + min(moss,.25)*.22;
`
const rock = `
  vec3 p = ridgePoint*.38;
  vec3 w = pow(abs(normalize(ridgeAxis)),vec3(4.));
  w /= dot(w,vec3(1.));
  vec3 granite = texture2D(map,p.zy).rgb*w.x + texture2D(map,p.xz).rgb*w.y + texture2D(map,p.xy).rgb*w.z;
  float grain = valueOf(texture2D(map,mat2(1.8,1.4,-1.4,1.8)*vec2(p.x+p.z,p.y-.4*p.z)).rgb);
  float relief = valueOf(granite)*.7+grain*.27;
  vec3 stone = mix(vec3(valueOf(granite)),granite,.22);
  diffuseColor.rgb *= clamp(stone*4.2+.16+(grain-.18)*1.25,.25,1.94);
`
// Screen-space surface gradient perturbs only lighting, never depth.
const reliefNormal = `
  vec3 dp1 = dFdx(-vViewPosition), dp2 = dFdy(-vViewPosition);
  vec3 r1 = cross(dp2,normal), r2 = cross(normal,dp1);
  float determinantR = dot(dp1,r1);
  vec3 gradientR = r1*dFdx(relief) + r2*dFdy(relief);
  normal = normalize(normal - sign(determinantR)*gradientR*RIDGE_DEPTH/max(abs(determinantR),1.e-7));
`
export function ridgeFinish(mat, type, keep) {
  const meadow = type === 'trail'
  const grass = meadow ? keep('ridge-grass', () => ridgeMap('grass')) : null
  if (grass && !grass.userData.sharedSurface) mat.addEventListener('dispose', () => grass.dispose())
  mat.defines.RIDGE_DEPTH = meadow ? '0.018' : '0.037'
  mat.customProgramCacheKey = () => 'ridgeline-' + type
  mat.onBeforeCompile = (shader) => {
    if (meadow) shader.uniforms.grassMap = { value: grass }
    shader.vertexShader =
      'varying vec3 ridgePoint; varying vec3 ridgeAxis;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n ridgePoint=position; ridgeAxis=normal;',
      )
    shader.fragmentShader =
      common +
      (meadow ? 'uniform sampler2D grassMap;\n' : '') +
      shader.fragmentShader
        .replace('#include <map_fragment>', meadow ? ground : rock)
        .replace('#include <color_fragment>', meadow ? '' : '#include <color_fragment>')
        .replace('#include <normal_fragment_maps>', reliefNormal)
  }
}
