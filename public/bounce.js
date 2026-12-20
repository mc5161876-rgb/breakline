import * as T from './three.js'
import { ground } from './arena.js'

// Pack the main solids and ramps into a small volume once per map. Coarser
// mips approximate the fraction of the sky obscured at successively larger
// radii. Unlike screen-space darkening this doesn't fade at the frame edge.
function coverage(map) {
  const unit = map.sea ? 3 : 6,
    offset = 2 - (map.sea?.bed ?? 0),
    nx = (map.width + 6) * unit,
    nz = (map.depth + 6) * unit,
    ny = Math.max(12, Math.ceil(Math.max(...map.boxes.map((b) => b.y + b.h)) + offset) + 1) * unit
  const values = new Uint8Array(nx * ny * nz)
  const row = (z, y) => nx * (z * ny + y)
  const index = (v, n) => Math.max(0, Math.min(n, Math.round(n / 2 + v * unit)))
  for (let z = 0; z < nz; z++)
    for (let x = 0; x < nx; x++) {
      const top = Math.round(
        ((map.sea?.bed ?? ground((x + 0.5 - nx / 2) / unit, (z + 0.5 - nz / 2) / unit, 0, map.id)) +
          offset) *
          unit,
      )
      for (let y = 0; y < top; y++) values[row(z, y) + x] = 255
    }
  for (const box of map.boxes) {
    const { x, z, w, h, d } = box
    const x0 = index(x - w / 2, nx),
      x1 = index(x + w / 2, nx)
    const z0 = index(z - d / 2, nz),
      z1 = index(z + d / 2, nz)
    const low = Math.round((box.y + offset) * unit),
      high = Math.min(ny, Math.round((box.y + offset + h) * unit))
    for (let i = z0; i < z1; i++)
      for (let j = low; j < high; j++) values.fill(255, row(i, j) + x0, row(i, j) + x1)
  }
  const map3d = new T.Data3DTexture(values, nx, ny, nz)
  map3d.format = T.RedFormat
  map3d.minFilter = T.LinearMipmapLinearFilter
  map3d.magFilter = T.LinearFilter
  map3d.generateMipmaps = true
  map3d.needsUpdate = true
  return { map3d, offset, inv: new T.Vector3(unit / nx, unit / ny, unit / nz) }
}
const declarations = `
varying vec3 surfacePoint;
varying vec3 surfaceAxis;
`
const occlusion = `
 uniform highp sampler3D buildingMass;
 uniform vec3 invSize;
 uniform float lowY;
 float obscured(vec3 offset, float level) {
   vec3 loc=vec3(.5, lowY*invSize.y,.5)+(surfacePoint+offset)*invSize;
   return textureLod(buildingMass, loc, level).r;
 }
`
const shade = `
  vec3 facing=normalize(surfaceAxis);
  float shelter=
    .76*obscured(facing*.225,.65)+
    .72*obscured(facing*.49,1.95)+
    .61*obscured(facing*1.24,3.25)+
    .72*obscured(facing*.52+vec3(0.,1.75,0.),3.6);
  float openAir=exp(-1.12*shelter);
  reflectedLight.indirectDiffuse*=mix(vec3(.12,.10,.085),vec3(1.),openAir);
  reflectedLight.directDiffuse*=.82+.18*openAir;
`

export function lightVolume(group, map) {
  const { map3d, inv, offset } = coverage(map)
  for (const mesh of group.children) {
    if (!/^landscape • (cast|slab|grain|paving|steel|oak|sign)$/.test(mesh.name)) continue
    const mat = mesh.material
    const compile = mat.onBeforeCompile,
      key = mat.customProgramCacheKey()
    mat.customProgramCacheKey = () => key + '-bounce2'
    mat.onBeforeCompile = (shader, renderer) => {
      compile.call(mat, shader, renderer)
      shader.uniforms.buildingMass = { value: map3d }
      shader.uniforms.invSize = { value: inv }
      shader.uniforms.lowY = { value: offset }
      shader.vertexShader =
        declarations +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
       #include <begin_vertex>
       surfacePoint=position;
       surfaceAxis=normal;`,
        )
      shader.fragmentShader =
        declarations + occlusion + shader.fragmentShader.replace('#include <aomap_fragment>', shade)
    }
  }
  return () => map3d.dispose()
}
