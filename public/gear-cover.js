import * as T from './three.js'
import { standingEye } from './stance.js'

// Clip only the pieces of a remote rig that poke out of the opposite
// face of a solid wall. The four edges stop the mask at doors and ledges.
// Short cover and broken windows keep their usual depth test.
function intact(boards, start, end) {
  for (let i = start; i < end; i++) if (!boards?.[i]) return false
  return true
}

export function barrier(map) {
  const walls = (map.sightBoxes ?? map.boxes).filter(
    (b) => b.panel == null && b.h >= 1.85 && Math.min(b.w, b.d) < 1.6,
  )
  for (const [i, panel] of (map.panels ?? []).entries()) {
    const start = i * 6
    walls.push({ ...panel, start, end: start + 6 })
    // Each vertical shutter lane opens independently. A single missing
    // slat leaves its whole lane to the normal depth test.
    for (const first of [start, start + 3]) {
      const b = map.boards[first]
      walls.push({ ...b, h: panel.h, start: first, end: first + 3 })
    }
  }
  return (eye, p, boards) => {
    if (!p?.hp || p.death) return
    let nearest = 1.6,
      wall
    for (const b of walls) {
      if (p.y + standingEye < b.y || p.y + 1 > b.y + b.h) continue
      const alongX = b.w > b.d
      const half = (alongX ? b.d : b.w) / 2
      const normal = alongX ? p.z - b.z : p.x - b.x
      const depth = Math.abs(normal) + half
      if (depth >= nearest || Math.abs(normal) <= half) continue
      const across = alongX ? p.x - b.x : p.z - b.z
      if (Math.abs(across) > (alongX ? b.w : b.d) / 2) continue
      const camera = alongX ? eye.z - b.z : eye.x - b.x
      if (Math.sign(normal) * camera >= -half) continue
      if (b.start != null && !intact(boards, b.start, b.end)) continue
      nearest = depth
      wall = b
    }
    return wall
  }
}

function orient(planes, wall, p) {
  const { x, y, z, w, d, h } = wall
  if (w > d) {
    const sign = Math.sign(p.z - z)
    planes[0].setComponents(0, 0, sign, -sign * z)
    planes[1].setComponents(1, 0, 0, -x - w / 2)
    planes[2].setComponents(-1, 0, 0, x - w / 2)
  } else {
    const sign = Math.sign(p.x - x)
    planes[0].setComponents(sign, 0, 0, -sign * x)
    planes[1].setComponents(0, 0, 1, -z - d / 2)
    planes[2].setComponents(0, 0, -1, z - d / 2)
  }
  planes[3].setComponents(0, 1, 0, -y - h)
  planes[4].setComponents(0, -1, 0, y)
}

// Fade the silhouette as one sheet. A single coverage pattern across every
// mesh keeps teeth, eyes and equipment from showing through the outer shell.
// Only the existing seat-local copies ever see this shader or its uniform.
function cutaway(material, coverage, samples) {
  const compile = material.onBeforeCompile
  const key = material.customProgramCacheKey()
  const multi = samples > 1 && !material.transparent && material.blending === T.NormalBlending
  const count = multi ? samples : 1
  if (multi) {
    // Coverage selects colour samples. Leave the canvas alpha alone so
    // drawing it over a previous recording frame never leaves a ghost.
    material.blendSrc = material.blendDstAlpha = T.OneFactor
    material.blendDst = material.blendSrcAlpha = T.ZeroFactor
    // Enable coverage only after the shadow pass so Three keeps its
    // existing depth materials and the same shadows for every seat.
    const render = material.onBeforeRender
    material.onBeforeRender = function () {
      render.apply(this, arguments)
      this.alphaToCoverage = true
      this.blending = coverage.value >= 0 ? T.CustomBlending : T.NormalBlending
    }
  }
  // Transparent flashes and glow already blend. Attenuate them a little
  // farther from the lens so even an aligned muzzle can't flood the screen.
  const mask = material.transparent
    ? `gl_FragColor.a *= min(squadCoverage, 1.0 - smoothstep(1.8, 3.5, gl_FragCoord.w));
       if (gl_FragColor.a <= 0.0) discard;`
    : `float visibility = min(squadCoverage, 1.0 - smoothstep(2.65, 8.0, gl_FragCoord.w));
       float jitter = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584))));
       float kept = floor(visibility * ${count}.0 + jitter);
       if (kept < 0.5) discard;
       gl_FragColor.a *= kept / ${count}.0;`
  material.customProgramCacheKey = () => key + '-squad-' + (material.transparent ? 'blend' : count)
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer)
    shader.uniforms.squadCoverage = coverage
    // Preserve opaque atlas alpha and the hard wall mask even when the
    // framebuffer supports multisample coverage for the overlap itself.
    shader.fragmentShader =
      (multi ? '#undef ALPHA_TO_COVERAGE\n#define OPAQUE\n' : '') +
      'uniform float squadCoverage;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `#include <opaque_fragment>
         if (squadCoverage >= 0.0) { ${mask} }`,
      )
  }
}

export function wallMask(renderer) {
  const copies = new WeakMap()
  const changed = []
  let enabled, samples
  function apply(body, p, wall, pulse, visibility) {
    if (!p || !body?.visible) return
    if (!copies.has(body))
      copies.set(body, {
        planes: Array.from({ length: 5 }, () => new T.Plane()),
        materials: new WeakMap(),
        coverage: visibility == null ? null : { value: visibility },
      })
    const { planes, materials, coverage } = copies.get(body)
    if (coverage) {
      coverage.value = visibility
      if (samples == null) {
        const gl = renderer.getContext()
        samples = Math.max(1, gl.getParameter(gl.SAMPLES))
      }
    }
    // Keep one program variant from the first draw. Going behind a wall
    // then changes only uniforms, with no mid-fight shader compilation.
    if (wall) orient(planes, wall, p)
    else planes[0].setComponents(0, 1, 0, 1000)
    // Equipment and body materials can be shared by several seats. Keep
    // the originals intact and restore them before drawing the viewmodel.
    function masked(original) {
      let m = materials.get(original)
      if (!m) {
        m = original.clone()
        m.onBeforeCompile = original.onBeforeCompile
        m.onBeforeRender = original.onBeforeRender
        m.customProgramCacheKey = original.customProgramCacheKey.bind(original)
        m.clippingPlanes = planes
        m.clipIntersection = true
        if (coverage) cutaway(m, coverage, samples)
        if (original.color) m.color = original.color
        if (original.emissive) m.emissive = original.emissive
        original.addEventListener('dispose', () => m.dispose())
        materials.set(original, m)
      }
      if (coverage) {
        m.alphaToCoverage = original.alphaToCoverage
        m.blending = original.blending
      }
      m.opacity = original.opacity
      return m
    }
    function clip(o) {
      if (!o.isMesh || !o.material) return
      if (!changed.length) {
        enabled = renderer.localClippingEnabled
        renderer.localClippingEnabled = true
      }
      const m = o.material
      changed.push(o, m)
      o.material = Array.isArray(m) ? m.map(masked) : masked(m)
    }
    body.traverseVisible(clip)
    if (pulse?.visible) clip(pulse)
    return planes
  }
  function restore() {
    if (!changed.length) return
    for (let i = 0; i < changed.length; i += 2) changed[i].material = changed[i + 1]
    changed.length = 0
    renderer.localClippingEnabled = enabled
  }
  return { apply, restore }
}
