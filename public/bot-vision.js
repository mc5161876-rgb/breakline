import * as T from './three.js'

// Draw only a small square around the posed bot. The color channel gives us
// its silhouette, and the depth channel lets the main view's walls mask the
// striped fill. This pass runs after the arena and before the player's hands.
const side = 640
const layer = 29
const radius = 1.8
const vertexShader = `
  uniform vec3 crop;
  uniform vec2 frameScale;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(crop.xy + position.xy * crop.z * frameScale, 0., 1.);
  }
`
const fragmentShader = `
  uniform sampler2D shape, surface;
  uniform float pixel, scale;
  varying vec2 vUv;
  float sampleAt(vec2 offset) {
    return texture2D(shape, vUv + offset).r;
  }
  // Sample in screen pixels so a distant target keeps a crisp, continuous
  // outline even when the helmet only covers a few pixels.
  vec2 ring(float width) {
    vec2 p = vec2(width * pixel, 0.);
    vec2 q = p.xx * .707107;
    vec4 a = vec4(sampleAt(p), sampleAt(-p), sampleAt(p.yx), sampleAt(-p.yx));
    vec4 b = vec4(sampleAt(q), sampleAt(-q), sampleAt(vec2(q.x,-q.y)), sampleAt(vec2(-q.x,q.y)));
    vec4 hi = max(a, b), lo = min(a, b);
    return vec2(max(max(hi.x, hi.y), max(hi.z, hi.w)), min(min(lo.x, lo.y), min(lo.z, lo.w)));
  }
  void main() {
    float inside = sampleAt(vec2(0.));
    vec2 inner = ring(1.35);
    vec2 outer = ring(2.65);
    float edge = max(inner.x, inside) - min(inner.y, inside);
    float key = max(outer.x, inner.x) - inside;
    if (max(max(edge, key), inside) < .01) discard;
    vec3 red = vec3(1., .045, .095);
    if (edge > .06 || inside < .5) {
      // A fine dark keyline is legible on bright sky or orange masonry.
      float stroke = smoothstep(.05, .87, edge);
      vec3 ink = mix(vec3(.18, .012, .025), red, stroke);
      ink += vec3(0., .20, .14) * inside * stroke;
      gl_FragColor = vec4(ink, max(.76 * key, stroke));
      gl_FragDepth = 1.;
    } else {
      // GreaterEqualDepth accepts these fragments only behind nearer cover.
      // Bias toward the eye so skin does not fight its own depth buffer.
      float depth = texture2D(surface, vUv).x;
      gl_FragDepth = depth - max(.000002, (1. - depth) * .004);
      float stripe = abs(fract((gl_FragCoord.x - gl_FragCoord.y) / (6. * scale)) - .5);
      float band = 1. - smoothstep(.09, .29, stripe);
      gl_FragColor = vec4(mix(vec3(.78, .015, .045), vec3(1., .25, .24), band), .73 + .18 * band);
    }
  }
`

export function botVision() {
  const target = new T.WebGLRenderTarget(side, side, {
    format: T.RedFormat,
    depthTexture: new T.DepthTexture(side, side, T.UnsignedIntType),
  })
  const mask = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, side: T.DoubleSide })
  const view = new T.PerspectiveCamera()
  const screen = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const uniforms = {
    shape: { value: target.texture },
    surface: { value: target.depthTexture },
    crop: { value: new T.Vector3() },
    frameScale: { value: new T.Vector2() },
    pixel: { value: 1 / side },
    scale: { value: 1 },
  }
  const overlay = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    depthFunc: T.GreaterEqualDepth,
  }))
  overlay.frustumCulled = false
  const point = new T.Vector3()
  const size = new T.Vector2()
  const clear = new T.Color()
  const included = []
  function include(o) {
    // Do not outline contact shadows, glow planes or inactive equipment.
    if (o.isMesh && o.material.depthWrite && !o.layers.isEnabled(layer)) {
      o.layers.enable(layer)
      included.push(o)
    }
  }
  return (renderer, scene, camera, body, planes = null) => {
    if (!body?.visible) return
    renderer.getDrawingBufferSize(size)
    const w = size.x, h = size.y
    point.copy(body.position)
    point.y += 0.94
    point.applyMatrix4(camera.matrixWorldInverse)
    const distance = -point.z
    if (distance + radius < camera.near || !w || !h) return
    const f = h * camera.projectionMatrix.elements[5] / 2
    const depth = Math.max(camera.near, distance - radius)
    if (Math.abs(point.x) > radius + w * (distance + radius) / (2 * f) ||
        Math.abs(point.y) > radius + h * (distance + radius) / (2 * f)) return
    const x = distance > radius ? Math.round(f * point.x / distance) : 0
    const y = distance > radius ? Math.round(f * point.y / distance) : 0
    const padding = radius * (f + Math.max(Math.abs(x), Math.abs(y))) / depth
    const span = Math.max(128, 2 * Math.ceil(padding + 8))
    const length = Math.min(span, Math.max(w, h))
    const cx = T.MathUtils.clamp(x, -Math.max(0, (w - length) / 2), Math.max(0, (w - length) / 2))
    const cy = T.MathUtils.clamp(y, -Math.max(0, (h - length) / 2), Math.max(0, (h - length) / 2))
    view.copy(camera, false)
    view.setViewOffset(w, h, (w - length) / 2 + cx, (h - length) / 2 - cy, length, length)
    view.layers.set(layer)
    const scale = T.MathUtils.clamp(h / 690, 1, 2)
    uniforms.pixel.value = scale / length
    uniforms.scale.value = scale
    uniforms.crop.value.set(2 * cx / w, 2 * cy / h, length)
    uniforms.frameScale.value.set(1 / w, 1 / h)
    const previousTarget = renderer.getRenderTarget()
    const background = scene.background
    const previous = scene.overrideMaterial
    const alpha = renderer.getClearAlpha()
    renderer.getClearColor(clear)
    body.traverseVisible(include)
    try {
      mask.clipIntersection = true
      mask.clippingPlanes = planes
      scene.overrideMaterial = mask
      scene.background = null
      renderer.setRenderTarget(target)
      renderer.setClearColor(0, 0)
      renderer.clear()
      renderer.render(scene, view)
    } finally {
      renderer.setRenderTarget(previousTarget)
      renderer.setClearColor(clear, alpha)
      scene.overrideMaterial = previous
      scene.background = background
      for (const mesh of included) mesh.layers.disable(layer)
      included.length = 0
    }
    renderer.render(overlay, screen)
  }
}
