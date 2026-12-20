import * as T from './three.js'

// The fixed sun only needs to draw immutable scenery once. The zero-length
// marker separates that depth from live shutters, cable cars and players.
// Copy back before live shadows so the existing shadow sampler still sees
// one full-resolution, depth-tested surface, even for the gun and hands.
export function arenaShadows(scene, sun, renderer) {
  const fixed = new T.Group()
  scene.add(fixed)
  const marker = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial())
  marker.geometry.setAttribute('position', new T.Float32BufferAttribute([], 3))
  marker.frustumCulled = false
  marker.layers.set(7)
  sun.shadow.camera.layers.enable(7)
  scene.add(marker)
  let cache,
    ready = false
  function invalidate() {
    ready = false
    for (const child of fixed.children) child.castShadow = true
    renderer.shadowMap.needsUpdate = true
  }
  renderer.domElement.addEventListener('webglcontextrestored', invalidate)
  marker.onBeforeShadow = () => {
    const target = sun.shadow.map
    if (!target?.depthTexture) return
    if (!cache) {
      cache = new T.WebGLRenderTarget(target.width, target.height, {
        depthTexture: new T.DepthTexture(target.width, target.height, T.UnsignedIntType),
        format: T.RedFormat,
      })
      renderer.initRenderTarget(cache)
    }
    if (ready) renderer.copyTextureToTexture(cache.depthTexture, target.depthTexture)
    else {
      renderer.copyTextureToTexture(target.depthTexture, cache.depthTexture)
      for (const child of fixed.children) child.castShadow = false
      ready = true
    }
    renderer.setRenderTarget(target)
  }
  return (terrain) => {
    fixed.clear()
    const meshes = terrain.children.filter(
      (m) => m.userData.staticBatch && m.geometry.index && m.castShadow,
    )
    // Keep the original pass on devices with limited memory. The extra
    // depth and red attachments cost 20 MiB at 2048 square.
    marker.castShadow =
      !(navigator.deviceMemory <= 4) &&
      renderer.capabilities.maxTextureSize >= 4096 &&
      meshes.reduce((n, m) => n + m.geometry.index.count, 0) > 300000
    if (marker.castShadow) fixed.add(...meshes)
    else if (cache) {
      cache.dispose()
      cache = null
    }
    invalidate()
  }
}
