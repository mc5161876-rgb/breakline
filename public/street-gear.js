import * as T from './three.js'
import { rimLight } from './outfit-gear.js'
import { bind, sewing } from './street-tailor.js'
import { footballGear } from './street-football.js'
import { stageGear } from './street-stage.js'

// Shirt and trousers are also used by the underlying skinned garments.
// The Glacier jersey is the matching away strip, with dark block numbers.
const football = {
  Standard: [0x083495, 0x071a3a, 0xf6f6eb, 0xffa81c],
  Marine: [0x075968, 0x113544, 0xf8f1d3, 0x61e8dc],
  Glacier: [0xf6f6eb, 0x083495, 0x10296a, 0xffa81c],
  Canyon: [0xd25128, 0xe5dece, 0xffeac4, 0x153141],
  Violet: [0x513687, 0x241d43, 0xffdc86, 0xe6a5df],
  Forest: [0x225340, 0xe7b447, 0xfff5db, 0xffbf37],
  Graphite: [0x202933, 0x536371, 0xf5f6fa, 0x89c9d8],
  Rally: [0x9e192e, 0xe2d7c8, 0xfff9ec, 0xf9bd4b],
  Abyss: [0x162e50, 0x185174, 0x56f4cb, 0x97ceff],
}

const stage = {
  Standard: [0x811639, 0x172234, 0xe8dcc4, 0xf7bc59],
  Marine: [0x10676a, 0x182c3c, 0xffdbbf, 0xff8538],
  Glacier: [0xe8e8e1, 0x426186, 0x19496b, 0x62d7eb],
  Canyon: [0xba5029, 0x31221d, 0xffcf9d, 0x74ddd0],
  Violet: [0x68387b, 0x352836, 0xffbae7, 0xf4c983],
  Forest: [0x23432c, 0x212c26, 0xdfcc9b, 0xffce55],
  Graphite: [0x272733, 0x161622, 0xd6d9df, 0xee4164],
  Rally: [0xb31322, 0x212334, 0xfdf5db, 0xf6ba3f],
  Abyss: [0x263651, 0x211d39, 0x61dfda, 0xbe9bff],
}

export function streetPalette(kit) {
  const colors = kit.role === 'Football' ? football : stage
  const [shirt, pants, trim, accent] = Object.hasOwn(colors, kit.suit)
    ? colors[kit.suit]
    : colors.Standard
  return { shirt, pants, trim, accent }
}

const fabric = `
  #include <emissivemap_fragment>
  diffuseColor.rgb=uniformColor;
  float hardware=step(7.5,finishID)*(1.-step(12.5,finishID));
  float polished=step(10.5,finishID)*hardware;
  float lens=1.-step(.5,abs(finishID-10.));
  float metal=hardware-max(lens,polished);
  roughnessFactor=.77-hardware*.5;
  metalnessFactor=.04+metal*.61+polished*.17;
  if(finishID>12.5) {
    roughnessFactor=.65;
  } else if(hardware<.5) {
    // Fade the fine rib knit and jersey perforations before they alias.
    vec2 q=vec2(cutPoint.x+.61*cutPoint.z,cutPoint.y-.28*cutPoint.z);
    vec2 weave=q*182.;
    float nearField=1.-smoothstep(.22,.65,length(fwidth(weave)));
    float rim=1.-smoothstep(.12,.22,length(fract(weave)-.5));
    float yarn=.5+.5*sin(dot(q,vec2(2312.,3496.)));
    float fold=.032*sin(dot(q,vec2(41.,-88.))+sin(q.x*104.));
    diffuseColor.rgb*=.94+fold+nearField*(yarn*.1-rim*.29);
  } else {
    vec3 mirror=reflect(-normalize(vViewPosition),normal);
    float sky=mirror.y+.27*mirror.x-.11*mirror.z;
    float bounce=smoothstep(-.07,.17,sky);
    float rail=1.-smoothstep(.019,.085+fwidth(sky),abs(sky-.22));
    float gleam=pow(abs(dot(mirror,normalize(vec3(.45,.7,.38)))),14.);
    totalEmissiveRadiance+=uniformColor*metal*(.16+.49*bounce+.34*rail);
    totalEmissiveRadiance+=vec3(.95,.96,1.)*(metal*(.14*rail+.18*gleam)+polished*(.018*rail+.07*gleam));
    if(lens>.5) {
      totalEmissiveRadiance+=mix(vec3(.002,.003,.009),uniformColor,bounce)+.24*rail;
      diffuseColor.rgb*=.08;
      roughnessFactor=.14;
    }
  }
`

// The panels have no UV seams. Keep broad fabric compression in bind
// space, then fade the knit and pores at gameplay viewing distance.
const tailoring = `
  if (hardware < .5) {
    float y = cutPoint.y;
    float x = cutPoint.x;
    float s = abs(x-.015);
    float chest = smoothstep(.12,.175,s);
    float gathering = .078 + .68*chest + .52*(1.-smoothstep(.14,.32,y));
    float diagonal = y + .26*s + .024*sin(x*23.+y*11.);
    float pleat = sin(85.*diagonal + .85*sin(x*20.)) + .62*sin(149.*diagonal);
    float stitch = 1.-smoothstep(.006,.018,abs(y-.342));
    float seam = cos(38.*x+5.*sin(y*6.));
    diffuseColor.rgb *= .98 + gathering * (.12*pleat + .045*seam) - .07*chest*stitch;
    roughnessFactor = .72 + .046*seam;
  }
`
const colors = new Map()
function material(kit, { shirt, pants, trim, accent, skin = 0xbf865e }) {
  const key = [kit.role, shirt, pants, trim, accent, skin].join()
  if (colors.has(key)) return colors.get(key)
  const palette = [
    0x141923,
    shirt,
    pants,
    trim,
    accent,
    new T.Color(shirt).multiplyScalar(0.48),
    kit.role === 'Toymaker' ? 0xc3ad8b : 0xf3f0e5,
    0x28303a,
    0xf3af3c,
    0xc2d6e2,
    kit.role === 'Commando' ? 0x236049 : 0x234561,
    shirt,
    trim,
    skin,
    new T.Color(skin).multiply(new T.Color(0xb2705a)),
  ].map((tone) => new T.Color(tone))
  const m = new T.MeshStandardMaterial({ name: kit.role + ' · ' + kit.suit, side: T.DoubleSide })
  const varsity = kit.role === 'Rapper' || kit.role === 'Football'
  m.customProgramCacheKey = () => (varsity ? 'varsity-knit' : 'street-knit-1')
  m.onBeforeCompile = (shader) => {
    shader.uniforms.streetDyes = { value: palette }
    const vary = 'varying vec3 uniformColor,cutPoint; varying float finishID;\n'
    shader.vertexShader =
      vary +
      'attribute float dye; uniform vec3 streetDyes[15];\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        uniformColor=streetDyes[int(dye)];
        cutPoint=position;
        finishID=dye;
      `,
      )
    shader.fragmentShader =
      vary +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        varsity ? fabric + tailoring : fabric,
      )
  }
  rimLight(m)
  colors.set(key, m)
  return m
}

// The reference bodies blend from pelvis to spine at the waist. Keep the
// long coat, jersey hem and zipper in that same bend when aiming or dancing.
// The crown and all other high fittings are rigidly weighted to the torso.
export function drape(geometry, cloth, skeleton, field = false) {
  const position = geometry.attributes.position
  if (!geometry.hasAttribute('skinIndex')) {
    const bones = new Uint8Array(position.count * 4)
    const weights = new Uint8Array(position.count * 4)
    const torso = skeleton.bones.findIndex((bone) => bone.name === 'Torso')
    const pelvis = skeleton.bones.findIndex((bone) => bone.name === 'Pelvis')
    for (let i = 0; i < position.count; i++) {
      const h = position.getY(i) + 0.916
      const weight = Math.round(
        255 * T.MathUtils.smoothstep(h, field ? 1.005 : 0.955, field ? 1.305 : 1.273),
      )
      bones[i * 4] = torso
      bones[i * 4 + 1] = pelvis
      weights[i * 4] = weight
      weights[i * 4 + 1] = 255 - weight
    }
    geometry.setAttribute('skinIndex', new T.Uint8BufferAttribute(bones, 4))
    geometry.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4, true))
  }
  const mesh = new T.SkinnedMesh(geometry, cloth)
  mesh.bind(skeleton, new T.Matrix4().makeTranslation(0, 0.916, 0))
  mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.4, -0.045), 0.86)
  return mesh
}

const patterns = new Map()
export function streetGear(body, kit) {
  const field = kit.role === 'Football'
  if (!field && kit.role !== 'Rapper') return []
  return fittedGear(body, kit, field ? footballGear : stageGear, streetPalette(kit))
}

// Shared mounting path for all bone-fitted outfits on the two player rigs.
export function fittedGear(body, kit, design, palette) {
  const field = kit.role === 'Football'
  const female = kit.sex === 'Female'
  const key = [kit.role, female].join()
  if (!patterns.has(key)) {
    const bindPose = bind(female)
    const panels = new Map()
    const part = (name) => {
      if (!panels.has(name)) panels.set(name, sewing())
      return panels.get(name)
    }
    design(part, bindPose, female)
    patterns.set(
      key,
      Array.from(panels, ([name, panel]) => [name, panel.finish(bindPose[name])]),
    )
  }
  const cloth = material(kit, palette)
  // Share geometry and finishes between players. Keep each mount independent
  // so a replay or a new colour choice cannot detach another player's kit.
  return patterns.get(key).map(([name, geometry]) => {
    const skeleton = name === 'Torso' && body.getObjectByName('Gloves')?.skeleton
    const mesh = skeleton ? drape(geometry, cloth, skeleton, field) : new T.Mesh(geometry, cloth)
    mesh.name = kit.role + ' · ' + name
    mesh.castShadow = mesh.receiveShadow = true
    return [body.getObjectByName(name), mesh]
  })
}
