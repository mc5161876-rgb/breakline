import * as T from './three.js'
import { complexion } from './role-cloth.js'
import { roleModel } from './role-models.js'
import { tones } from './wardrobe.js'

const styles = ['Tracker', 'Swimmer', 'Football', 'Farmer']
// The artisan's workshop shirt is rolled to the elbows on the male model.
const wrap = (kit) => (kit.role === 'Toymaker' && kit.sex === 'Male' ? 4 : styles.indexOf(kit.role))
export const shortSleeves = (kit) => wrap(kit) >= 0

// Both rigs use identical wrist pivots. Keep the original Harbor palms and
// finger morphs but borrow Flint's real exposed forearm and rolled sleeve.
export function rolledHands(hands, donor) {
  const rig = hands.clone()
  for (const arm of rig.children) {
    arm.remove(arm.children.find((o) => o.material.name.startsWith('Sleeve')))
    for (const part of donor.getObjectByName(arm.name).children) {
      if (/shirt|Forearm/.test(part.material.name)) arm.add(part.clone())
    }
  }
  return rig
}

export function forearm(kit) {
  const style = wrap(kit)
  if (style < 0) return null
  return [style, tones[kit.skin] ?? complexion[roleModel(kit)]]
}

// Both hand rigs store distance from the wrist along U. Read it in the
// original UV layout so the weave and borders stay put when an elbow bends,
// including on a reflected second grip.
const wrapping = `
  varying vec2 armUV;
  uniform float wrapStyle;
  uniform vec3 armTone;
  float inlay(float d, float span) {
    float aa = max(.001, fwidth(d));
    return 1. - smoothstep(span - aa * .5, span + aa * .5, abs(d));
  }
  vec3 coveredArm() {
    float u = armUV.x;
    // Across the band V is the wrist circumference, increasing toward the elbow.
    // Convert to turns before laying out the weave so both sides of the seam meet.
    float v = (armUV.y - 1.) / (1.689 + .665 * u);
    vec2 pore = texture2D(wear, armUV * .37).rg - .5;
    float width = .118;
    float d = u - .42;
    vec3 band = weave;
    if (wrapStyle < .5) {
      // Repeating inlaid diamonds and a stitched border.
      float tile = abs(fract(v * 8.) - .5) * .19 + abs(d);
      band = mix(ink, piping, inlay(tile, .082));
      band = mix(band, weave, inlay(tile, .054));
      band = mix(band, vec3(.88, .68, .38), inlay(tile, .019));
      band = mix(band, vec3(.8, .65, .39), inlay(abs(d) - .098, .009));
    } else if (wrapStyle < 1.5) {
      // Lane stripe and repeating blocks on the silicone timing strap.
      width = .086;
      band = mix(weave, ink, inlay(d, .049));
      band = mix(band, piping, inlay(fract(v * 12. + d * 3.) - .5, .27) * inlay(d, .039));
    } else if (wrapStyle < 2.5) {
      // Cross-wrap with contrasting tape along both edges.
      width = .167;
      float tape = fract(d * 16. + v);
      band = mix(weave, piping, inlay(abs(d) - .121, .027));
      band *= .89 + .14 * smoothstep(.03,.24,tape);
      band = mix(band, ink, inlay(abs(d) - .042, .009));
    } else if (wrapStyle < 3.5) {
      // Matching gingham on the farmer's bracelet.
      vec2 check = abs(fract(vec2(d * 6., v * 11.)) - .5);
      float across = inlay(check.x, .25);
      float around = inlay(check.y, .25);
      band = mix(weave, piping, (across + around) * .44);
      band = mix(band, ink, inlay(abs(d) - .102, .012));
    } else {
      // Riveted leather keeper and inlaid brass cogs.
      width=.146;
      vec2 pt=vec2(d,(fract(v*5.+.5)-.5)*.448);
      float angle=atan(pt.y,pt.x+.00001);
      float radius=length(pt);
      float wheel=inlay(radius,.085+.013*cos(8.*angle))*(1.-inlay(radius,.042));
      band=mix(vec3(.093,.038,.016),ink,.19);
      band=mix(band,piping,max(wheel,inlay(radius,.016)));
      band=mix(band,weave,.68*inlay(abs(d)-.119,.006));
    }
    float edge = abs(d) - width;
    float shade = 1. - .33 * inlay(edge, .028);
    float contact = smoothstep(.09,.31,u) * (1. - smoothstep(1.16,1.37,u));
    vec3 arm = armTone * (.67 + .19 * contact + .067 * pore.x + .035 * pore.y);
    arm = mix(arm, band * (1. + pore.r * .17), inlay(d, width)) * shade;
    return arm;
  }
`

export function wristband(shader, [style, tone]) {
  shader.uniforms.wrapStyle = { value: style }
  shader.uniforms.armTone = { value: new T.Color(tone) }
  shader.vertexShader =
    'varying vec2 armUV;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\narmUV=uv;')
  shader.fragmentShader = shader.fragmentShader
    .replace('void main()', wrapping + 'void main()')
    .replace(
      '#include <lights_physical_fragment>',
      'diffuseColor.rgb=coveredArm();\n#include <lights_physical_fragment>',
    )
}
