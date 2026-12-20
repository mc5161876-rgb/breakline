import * as T from './three.js'

// The practice target does not push the player away. Give the entire
// silhouette one shared screen mask when walking through it, so its eyes,
// clothing and equipment never show through one another. Keep the original
// materials for all living opponents and for the foreground kit.
export function practiceScreen(renderer) {
  const gl = renderer.getContext()
  const samples = Math.max(1, gl.getParameter(gl.SAMPLES))
  const copies = new WeakMap()
  const opacity = { value: 1 }
  const changed = []
  function masked(original) {
    if (copies.has(original)) return copies.get(original)
    const m = original.clone()
    const key = original.customProgramCacheKey()
    m.alphaToCoverage = samples > 1
    m.customProgramCacheKey = () => key + '-practice'
    m.onBeforeCompile = function (shader, renderer) {
      original.onBeforeCompile.call(this, shader, renderer)
      shader.uniforms.practiceVisibility = opacity
      shader.fragmentShader =
        'uniform float practiceVisibility;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
         float sampleAt = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584))));
         float covered = floor(practiceVisibility * ${samples}.0 + sampleAt);
         if (covered < 0.5) discard;
         gl_FragColor.a *= covered / ${samples}.0;
        `,
        )
    }
    copies.set(original, m)
    return m
  }
  function apply(mesh) {
    if (!mesh.isMesh || !mesh.material) return
    const m = mesh.material
    changed.push(mesh, m)
    mesh.material = Array.isArray(m) ? m.map(masked) : masked(m)
  }
  function restore() {
    for (let i = 0; i < changed.length; i += 2) changed[i].material = changed[i + 1]
    changed.length = 0
  }
  return (body, eye, target) => {
    const height = Math.max(0, target.y - eye.y, eye.y - target.y - 1.86)
    const distance = Math.hypot(eye.x - target.x, height, eye.z - target.z)
    if (distance >= 0.75 || !body?.visible) return
    opacity.value = T.MathUtils.smoothstep(distance, 0.22, 0.75)
    body.traverseVisible(apply)
    return restore
  }
}
