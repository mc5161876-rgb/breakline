import { sleeveArt, stitchedSleeve } from './sleeve-art.js'
import * as T from './three.js'
import { attachment, dyes } from './outfit-gear.js'
import { dressInfected } from './infected-fx.js'
import { sanitizeWardrobe } from './wardrobe.js'
import { roleBody, prepareRole, wearRole } from './role-models.js'
import { cloth, rolePalette } from './role-cloth.js'
import { roleGear } from './role-gear.js'
import { forearm, wristband } from './wristband.js'
import { playerPanels } from './glove-finish.js'
import { embroider, gloveStyles } from './glove-embroidery.js'

const originals = new WeakMap(),
  treatments = new WeakMap()

// Rival weapons and team bodies are shallow material clones of the live kit.
// Never write to a shared source or derive a skin from another player's skin.
export function refinish(material, key, create) {
  const original = originals.get(material) ?? material
  if (!key) return original
  if (!treatments.has(original)) treatments.set(original, new Map())
  const cache = treatments.get(original)
  if (!cache.has(key)) {
    const variant = create(original)
    originals.set(variant, original)
    cache.set(key, variant)
  }
  return cache.get(key)
}

const pigments = `
  uniform vec3 ink, weave, piping;
  uniform float pattern;
  vec3 jacquard(vec3 p) {
    vec2 q=vec2(p.x*.91+p.z*.73,p.y);
    float u=6.283185*(q.x*4.+q.y*3.);
    float a=sin(u), b=sin(u-53.*q.x);
    vec3 color=weave;
    if (pattern==1. || pattern==8.) {
      float wave=sin(53.*q.y+a*1.16+b*.44);
      color=mix(weave,ink,.21+.17*wave);
    } else if (pattern==2. || pattern==5.) {
      // Interlocking short and long flecks of broken camouflage.
      vec2 cell=floor(q*41.);
      float chip=sin(cell.x*9.+cell.y*4.)+a+.63*b;
      float fade=1.-smoothstep(.008,.042,length(fwidth(q)));
      color=mix(weave,ink,.16+fade*(step(.51,chip)*.38-.07));
      color=mix(color,piping,.18*step(1.7,chip)*fade);
    } else if (pattern==3. || pattern==6.) {
      float band=sin(59.*q.y+4.*cos(13.*q.x)+sin(u));
      color=mix(weave,ink,.18+.20*smoothstep(.71,.91,band));
    } else {
      float diagonal=abs(fract(q.x*4.-q.y*5.)-.5);
      color=mix(weave,ink,.12+.17*smoothstep(.27,.3,diagonal));
    }
    return color;
  }
`
const tailor = `
  varying vec3 bindPoint;
  uniform float fitted, covered;
`
const tailoring = `
  vec3 p=bindPoint;
  if (covered>.5 && p.y>1.527 && p.z<.053 && abs(p.x-.022)<.154) discard;
  if (fitted>.5 && (covered>.5 || p.y<1.50 || p.z>.047 || p.z<-.25 || abs(p.x-.022)>.112 && p.y<1.61)) {
    vec3 original=diffuseColor.rgb;
    float fold=clamp(dot(original,vec3(1.84,2.12,.83)),.13,1.18);
    float cuff=abs(p.x-.022);
    float seam=p.y-.19*cuff;
    float tape=1.-smoothstep(.012,.012+fwidth(seam),abs(seam-1.29));
    float hem=1.-smoothstep(.006,.006+fwidth(seam),abs(seam-1.262));
    vec3 top=jacquard(p);
    if (p.z>.075 || (p.y>1.02 && p.y<1.34 && cuff<.154)) top=mix(ink,top,.39);
    top=mix(top,piping,.87*max(tape,hem));
    // A pair of webbing bands shapes the knees, a narrow stripe catches
    // the light on the side of the trousers. The boot soles stay darker.
    vec3 legs=mix(ink,jacquard(p),.28);
    float band=abs(abs(p.y-.48)-.091);
    if (band<.024 || p.y<.196) legs*=.4;
    if (abs(p.y-.708)<.018 && p.x<-.06) legs=piping;
    if (abs(p.y-.661)<.009 && p.x<-.06) legs=piping;
    diffuseColor.rgb=mix(legs,top,smoothstep(.933,.951,p.y))*fold+original*.073;
  }
`

function dye(source, color, region, cover = false, custom = null, band = null, detail = 0) {
  const active = color !== 'Standard' || !!custom
  const key = active || cover ? [region, color, cover, custom, band, detail].join(':') : null
  return refinish(source, key, (original) => {
    const m = original.clone()
    m.onBeforeRender = original.onBeforeRender
    const [low, main, trim] = custom ?? dyes[color]
    const costume = region === 'body'
    const sleeve = region === 'sleeve'
    m.customProgramCacheKey = () =>
      original.customProgramCacheKey() + '-dye-' + (band ? 'arm' : detail ? 'pattern' : region)
    m.userData.cloth = color
    m.onBeforeCompile = (shader, renderer) => {
      original.onBeforeCompile(shader, renderer)
      Object.assign(shader.uniforms, {
        ink: { value: new T.Color(low) },
        weave: { value: new T.Color(main) },
        piping: { value: new T.Color(trim) },
        pattern: { value: Object.keys(dyes).indexOf(color) },
      })
      if (costume) {
        shader.uniforms.covered = { value: Number(cover) }
        shader.uniforms.fitted = { value: Number(active) }
        shader.vertexShader =
          tailor +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nbindPoint=position;',
          )
        shader.fragmentShader =
          pigments +
          tailor +
          shader.fragmentShader.replace(
            '#include <color_fragment>',
            '#include <color_fragment>\n' + tailoring,
          )
      } else if (detail) {
        stitchedSleeve(shader, detail, original.name)
      } else if (band) {
        shader.fragmentShader = pigments + shader.fragmentShader
        wristband(shader, band)
      } else {
        // Preserve sew lines, contact shadows and finger morphs. The GPU
        // samples the unposed hand so the new weave bends with the fingers.
        const cloth = sleeve
          ? `
          float level=clamp(dot(diffuseColor.rgb,vec3(4.,6.,2.)),.21,1.24);
          vec3 color=jacquard(.094*localPos);
          float arm=length(localPos);
          float edge=abs(fract((arm-.95)*.81+.5)-.5);
          color=mix(color,piping,.58*(1.-smoothstep(.018,.018+fwidth(edge),edge)));
          color=mix(color,ink,.41*(1.-smoothstep(.02,.02+fwidth(edge),abs(edge-.061))));
          vec2 grid=vec2(localPos.y+localPos.x*.35,arm-localPos.x*.2);
          vec2 line=abs(fract(grid*17.)-.5);
          float seam=1.-smoothstep(.01,.12+fwidth(arm),min(line.x,line.y));
          vec2 grain=texture2D(wear,grid*.7).rg-.5;
          diffuseColor.rgb=color*level*(1.+grain.x*.23+grain.y*.29-seam*.16);
        `
          : `
          float brightness=dot(diffuseColor.rgb,vec3(.3,.58,.12));
          float napLevel=clamp(brightness*9.+.18,.21,1.14);
          vec3 pane=mix(ink,weave,smoothstep(.019,.075,brightness));
          pane=mix(pane,piping,smoothstep(.095,.16,brightness));
          diffuseColor.rgb=pane*napLevel;
        `
        shader.fragmentShader =
          pigments +
          shader.fragmentShader.replace(
            '#include <lights_physical_fragment>',
            '{' + cloth + '}\n#include <lights_physical_fragment>',
          )
      }
    }
    return m
  })
}

function glove(mesh, style) {
  if (!Object.hasOwn(gloveStyles, style)) {
    mesh.material = dye(mesh.material, style, 'glove')
    return
  }
  if (mesh.isSkinnedMesh) playerPanels(mesh.geometry)
  mesh.material = refinish(mesh.material, 'stitched-' + style, (original) =>
    embroider(original, style),
  )
}

const sleeves = {
  Infantry: [0x2c3626, 0x635e42, 0x968e65],
  Executive: [0x131923, 0x202c38, 0xf3e6ce],
  Ninja: [0x111623, 0x2a2b3d, 0x79262b],
  Claus: [0x5e0d18, 0x9d1b21, 0xf9e8d6],
  ChristmasElf: [0x203c22, 0x3d6236, 0xc39229],
  Farmer: [0x4b1b16, 0xb83b29, 0xe5cdb2],
  Toymaker: [0x244735, 0xf0dfbc, 0xdfaa43],
  DrDisrespect: [0x0c0c0f, 0x1a191e, 0xc2192b],
}
export function dressHands(rig, kit) {
  const { pants, shirt, trim } = rolePalette(kit)
  const classic =
    kit.sex === 'Female' && kit.role === 'ChristmasElf'
      ? [0x3a6541, 0xeee0c4, 0xb4352e]
      : sleeves[kit.role]
  const custom = kit.role ? (kit.suit === 'Standard' && classic) || [pants, shirt, trim] : null
  const band = forearm(kit)
  const detail = band ? 0 : sleeveArt(kit)
  if (kit.role) prepareRole(kit)
  rig.traverse((o) => {
    if (!o.isMesh) return
    const name = o.material.name
    if (/Sleeve|shirt|Forearm/.test(name))
      o.material = dye(
        o.material,
        kit.suit,
        'sleeve',
        false,
        custom,
        /Forearm/.test(name) ? band : null,
        detail,
      )
    else if (['Graphite weave', 'Leather', 'Rubber trim'].includes(name)) glove(o, kit.gloves)
  })
}

const outfits = new WeakMap()
const bare = sanitizeWardrobe()

// The two special mode costumes own their own hoods and material swaps.
// Restore the bare rig first so one mode never inherits another's mesh.
export function dress(body, raw, infected = false) {
  let state = outfits.get(body)
  if (!state) {
    const flint = body.getObjectByName('Flint')
    state = {
      flint: !!flint,
      suit: flint ?? body.getObjectByName('Harbor'),
      torso: body.getObjectByName('Torso'),
      hands: body.getObjectByName('Gloves'),
    }
    state.geometry = state.suit.geometry
    state.gear = []
    outfits.set(body, state)
  }
  const crowned = state.flint && state.suit.material.name === 'Flint | Champion'
  const kit = infected || crowned ? bare : (raw ?? bare)
  const previous = state.kit
  // When a challenge starts the champion can be installed before this rig
  // has ever drawn an ordinary outfit. Capture the real base on first use.
  if (!crowned && !state.source) state.source = state.suit.material
  const loaded = roleBody(kit)
  if (
    previous &&
    previous.role === kit.role &&
    previous.sex === kit.sex &&
    previous.skin === kit.skin &&
    previous.markings === kit.markings &&
    state.loaded === loaded &&
    infected === state.infected &&
    crowned === state.crowned &&
    previous.suit === kit.suit &&
    previous.gloves === kit.gloves &&
    previous.head === kit.head &&
    previous.vest === kit.vest
  ) {
    const changed = !!state.refresh
    state.refresh = false
    return changed
  }
  if (state.infected) dressInfected(body, false)
  state.kit = sanitizeWardrobe(kit)
  state.infected = infected
  state.crowned = crowned
  const { head, suit, gloves } = state.kit
  const cover = head !== 'Standard' && head !== 'Comms'
  wearRole(state, loaded)
  for (const [joint, piece] of state.gear) joint.remove(piece)
  state.gear = []
  const model = state.suit
  model.geometry = loaded?.geometry ?? state.geometry
  if (loaded) {
    model.material = cloth(loaded, state.kit)
    model.userData.role = state.kit.role
    model.userData.sex = state.kit.sex
    model.userData.skin = state.kit.skin
    model.userData.markings = state.kit.markings
    state.gear = roleGear(body, state.kit)
    for (const [joint, piece] of state.gear) joint.add(piece)
  } else {
    delete model.userData.role
    delete model.userData.sex
    delete model.userData.skin
    delete model.userData.markings
    if (!crowned) model.material = dye(state.source, suit, 'body', cover)
    if (state.kit.role) {
      // A frozen podium or replay may never receive another snapshot.
      // Only finish this exact selection; never revive a discarded one.
      const intended = state.kit
      prepareRole(intended).then((ok) => {
        if (!ok || state.kit !== intended || state.loaded) return
        dress(body, intended)
        state.refresh = true
      })
    }
  }
  glove(state.hands, gloves)
  for (const part of ['head', 'vest']) {
    if (state[part]) state.torso.remove(state[part])
    const item = attachment(part, state.kit[part], suit, state.flint)
    if (item) state.torso.add(item)
    state[part] = item
  }
  if (infected) dressInfected(body, true)
  return true
}
