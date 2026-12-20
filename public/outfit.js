import { sleeveArt, stitchedSleeve } from './sleeve-art.js'
import * as T from './three.js'
import { attachment, dyes } from './outfit-gear.js'
import { dressInfected } from './infected-fx.js'
import { sanitizeWardrobe, wardrobeOptions } from './wardrobe.js'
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
  uniform float fitted, covered, carrierStyle, mountaineer;
`
const tailoring = `
  vec3 p=bindPoint;
  if (covered>.5 && p.y>1.527 && p.z<.053 && abs(p.x-.022)<.154) discard;
  if (fitted>.5 && (covered>.5 || p.y<1.49 || (mountaineer<.5 && p.y>1.673) || p.z>.047 || p.z<-.25 || abs(p.x-.022)>.112 && p.y<1.61)) {
    vec3 original=diffuseColor.rgb;
    float lightness=dot(original,vec3(.28,.61,.11));
    float fold=clamp(sqrt(lightness*4.2),.32,1.05);
    float cuff=abs(p.x-.022);
    // Keep the woven pattern on fabric. The webbing, pack and trousers
    // are quieter so the fitted equipment reads against them at distance.
    vec3 top=mix(weave,jacquard(p),.56);
    float pack=smoothstep(.075,.115,p.z);
    float rig=1.-smoothstep(.144,.189,cuff);
    float sleeve=smoothstep(.17,.21,cuff);
    float body=rig*(1.-mountaineer)*smoothstep(1.0,1.04,p.y);
    top=mix(top,ink,max(pack*.86,body*.7));
    float seam=p.y-.14*cuff;
    float tape=1.-smoothstep(.012,.014+fwidth(seam),abs(seam-1.29));
    float hem=1.-smoothstep(.004,.006+fwidth(seam),abs(seam-1.261));
    // Each carrier uses its own visual cue. Reflectors on rescue shells,
    // split chevrons on plates, a radio band or a diagonal climbing sling.
    if(carrierStyle==3.) {
      top=mix(top,piping,.56*max(tape,hem)*sleeve);
    } else if(carrierStyle==1.) {
      top=mix(top,ink,.67*sleeve);
      top=mix(top,piping,.8*sleeve*hem);
    } else if(carrierStyle==2.) {
      top=mix(top,ink,.55*(1.-smoothstep(.03,.034,abs(seam-1.28)))*sleeve);
      top=mix(top,piping,.75*tape*sleeve);
    } else if(carrierStyle==4.) {
      top=mix(top,ink,.7*smoothstep(1.17,1.19,p.y+.34*p.x));
      top=mix(top,piping,.72*sleeve*step(.0,p.x)*max(tape,hem));
    }
    if(mountaineer<.5 && p.y>1.673) top=mix(ink,top,smoothstep(1.699,1.706,p.y));
    vec3 legs=mix(ink,weave,.095);
    float knee=1.-smoothstep(.065,.092,abs(p.y-.48));
    float boot=1.-smoothstep(.18,.205,p.y);
    legs=mix(legs,vec3(.012,.017,.022),max(knee*.68,boot*.83));
    if(carrierStyle==3. && abs(p.y-.695)<.012) legs=piping;
    diffuseColor.rgb=mix(legs,top,smoothstep(.926,.968,p.y))*fold+original*.051;
  }
  // The two base outfits retain their baked cloth. Embroider Harbor's
  // field bars and Flint's ridge insignia directly onto the chest fabric.
  if(carrierStyle==0. && p.z<-.115 && p.z>-.24 && p.y>1.26 && p.y<1.41) {
    vec2 patchUV=(p.xy-vec2(mix(.018,.110,mountaineer),1.336))*mix(1100.,1480.,mountaineer);
    vec2 edgeUV=abs(patchUV);
    float border=max(edgeUV.x-56.,edgeUV.y-23.);
    float badge=1.-smoothstep(0.,1.+fwidth(border),border);
    float bars=max(abs(fract((patchUV.x+.46*patchUV.y)/20.+.5)-.5)*20.-5.,max(edgeUV.y-14.,edgeUV.x-31.));
    float peaks=max(abs(patchUV.y+abs(patchUV.x)*.71-10.)-3.,edgeUV.x-31.);
    float icon=mix(bars,peaks,mountaineer);
    float thread=max(1.-smoothstep(0.,1.+fwidth(icon),icon),1.-smoothstep(.6,1.9+fwidth(border),abs(border+3.)));
    vec3 backing=mix(vec3(.029,.039,.026),vec3(.019,.033,.046),mountaineer);
    vec3 yarn=mix(vec3(.46,.38,.18),vec3(.91,.65,.29),mountaineer);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(backing,yarn,thread),badge);
  }
`

function dye(source, color, region, { cover = false, custom, band, detail, carrier = -1 } = {}) {
  const active = color !== 'Standard' || !!custom
  const key =
    active || cover || carrier >= 0
      ? [region, color, cover, custom, band, detail, carrier].join(':')
      : null
  return refinish(source, key, (original) => {
    const m = original.clone()
    m.onBeforeRender = original.onBeforeRender
    const [low, main, trim] = custom ?? dyes[color]
    const costume = region === 'body'
    const sleeve = region === 'sleeve'
    m.customProgramCacheKey = () =>
      original.customProgramCacheKey() + '-dye-' + (band ? 'arm' : detail ? 'pattern' : region)
    if (active || cover) m.userData.cloth = color
    m.onBeforeCompile = (shader, renderer) => {
      original.onBeforeCompile(shader, renderer)
      Object.assign(shader.uniforms, {
        ink: { value: new T.Color(low) },
        weave: { value: new T.Color(main) },
        piping: { value: new T.Color(trim) },
        pattern: { value: Object.keys(dyes).indexOf(color) },
      })
      if (costume) {
        shader.uniforms.carrierStyle = { value: carrier }
        shader.uniforms.mountaineer = { value: Number(original.name.startsWith('Flint')) }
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
  Executive: [0x131923, 0x202c38, 0xf3e6ce],
  Claus: [0x530d1a, 0x9e1123, 0xf9e8d6],
  ChristmasElf: [0x144335, 0x226747, 0xffc15d],
  Farmer: [0x4b1b16, 0xb83b29, 0xe5cdb2],
  Toymaker: [0x184842, 0xe2cdb2, 0xf6c161],
  DrDisrespect: [0x0c0c0f, 0x1a191e, 0xc2192b],
}
export function dressHands(rig, kit) {
  const { pants, shirt, trim } = rolePalette(kit)
  const classic =
    kit.sex === 'Female' && kit.role === 'ChristmasElf'
      ? [0x144335, 0xeee0c4, 0xb4352e]
      : sleeves[kit.role]
  const custom = kit.role ? (kit.suit === 'Standard' && classic) || [pants, shirt, trim] : null
  const band = forearm(kit)
  const detail = band ? 0 : sleeveArt(kit)
  if (kit.role) prepareRole(kit)
  rig.traverse((o) => {
    if (!o.isMesh) return
    const name = o.material.name
    if (/Sleeve|shirt|Forearm/.test(name))
      o.material = dye(o.material, kit.suit, 'sleeve', {
        custom,
        band: /Forearm/.test(name) ? band : null,
        detail,
      })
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
    previous.rig === kit.rig &&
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
    if (!crowned) {
      // Auto is the untouched base used by the challenge and infected modes.
      const carrier =
        state.kit.rig === 'Auto' && state.kit.vest === 'Standard'
          ? -1
          : wardrobeOptions.vest.indexOf(state.kit.vest)
      model.material = dye(state.source, suit, 'body', { cover, carrier })
    }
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
