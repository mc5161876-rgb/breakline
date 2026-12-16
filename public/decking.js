import * as T from './three.js'
import { canvas, seeded } from './land-surface.js'

// One plate per two-metre bay. Bake the small relief and hardware into
// the mip chain, so the tread fades cleanly at a grazing angle.
function plate() {
  const n = 512,
    c = canvas(n),
    random = seeded(2174)
  function strip(x, y, w, h, ink) {
    c.fillStyle = ink
    c.fillRect(x, y, w, h)
  }
  strip(0, 0, n, n, '#999')
  const pitch = 16
  c.lineCap = 'round'
  for (let y = 40; y < n - 32; y += pitch) {
    for (let x = 24; x < n - 20; x += pitch) {
      if ((x < 40 || x > n - 40) && (y < 56 || y > n - 56)) continue
      const s = (x + y) % (pitch * 2) ? 1 : -1
      const l = 3.55 + random() * 0.6
      for (const [v, w, ink] of [
        [1.4, 4.4, '#727272'],
        [0, 3.5, '#aaa'],
        [-1, 1.3, '#ccc'],
      ]) {
        c.strokeStyle = ink
        c.lineWidth = w
        c.beginPath()
        c.moveTo(x - l, y - s * l + v)
        c.lineTo(x + l, y + s * l + v)
        c.stroke()
      }
    }
  }
  // Brushed edge, rolled lip and the dark gasket under the long joint.
  for (const y of [0, n]) {
    c.save()
    c.translate(0, y)
    if (y) c.scale(1, -1)
    strip(0, 0, n, 26, '#888')
    strip(0, 0, n, 19, '#acacac')
    strip(0, 0, n, 5, '#606060')
    strip(0, 0, n, 2, '#292929')
    strip(0, 5, n, 2, '#dadada')
    strip(0, 19, n, 2, '#555')
    strip(0, 22, n, 1, '#ccc')
    c.restore()
  }
  for (const x of [0, n]) {
    c.save()
    c.translate(x, 0)
    if (x) c.scale(-1, 1)
    strip(0, 0, 10, n, '#858585')
    strip(0, 0, 5, n, '#515151')
    strip(0, 0, 2, n, '#292929')
    strip(5, 0, 2, n, '#cbcbcb')
    c.restore()
  }
  for (const y of [13, n - 13])
    for (const x of [26, 140, 256, 372, n - 26]) {
      const phase = random() * Math.PI
      for (const [r, v, ink, sides] of [
        [7, 1, '#525252', 24],
        [6, 0, '#bfbfbf', 24],
        [5, 0, '#606060', 24],
        [4.6, -0.6, '#e3e3e3', 6],
        [3.8, 0, '#aaa', 6],
        [1.9, 0, '#414141', 6],
      ]) {
        c.fillStyle = ink
        c.beginPath()
        for (let j = 0; j < sides; j++) {
          const a = phase + (j * Math.PI * 2) / sides
          c.lineTo(x + r * Math.cos(a), y + v + r * Math.sin(a))
        }
        c.fill()
      }
    }
  c.lineCap = 'butt'
  for (let i = 0; i < 146; i++) {
    const x = random() * n,
      y = random() * n
    c.strokeStyle = random() < 0.55 ? '#2223' : '#fff4'
    c.lineWidth = 0.3 + random() * 0.75
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(x + random() * 54 - 27, y + random() * 22 - 11)
    c.stroke()
  }
  const h = c.getImageData(0, 0, n, n).data
  // Independent tiling noise for larger, irregular patches of scuffing.
  for (const size of [8, 32, 121, 512]) {
    const ctx = canvas(size + 1),
      pixels = ctx.createImageData(size + 1, size + 1)
    for (let y = 0; y <= size; y++)
      for (let x = 0; x <= size; x++) {
        const p = 4 * (y * (size + 1) + x)
        pixels.data[p] =
          x === size || y === size
            ? pixels.data[4 * ((y % size) * (size + 1) + (x % size))]
            : random() * 255
        pixels.data[p + 3] = 255
      }
    ctx.putImageData(pixels, 0, 0)
    c.globalAlpha = size === 8 ? 1 : 0.34
    c.drawImage(ctx.canvas, 0.5, 0.5, size, size, 0, 0, n, n)
  }
  // Tangent slopes in RG, plate brightness in B, weather field in A.
  const data = c.getImageData(0, 0, n, n).data
  for (let p = 0; p < data.length; p += 4) {
    data[p + 3] = data[p]
    const x = p % (n * 4)
    data[p] =
      128 + 0.88 * (h[p + (x === 0 ? 4 * n - 4 : -4)] - h[p + (x === 4 * n - 4 ? 4 - 4 * n : 4)])
    data[p + 1] =
      128 + 0.88 * (h[(p - 4 * n) & (data.length - 1)] - h[(p + 4 * n) & (data.length - 1)])
    data[p + 2] = h[p] + (random() - 0.5) * 23
  }
  const map = new T.DataTexture(new Uint8Array(data.buffer), n, n)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

// Broad wear crosses the plate boundaries. The final alpha sample is
// rotated off the seams so rows of panels don't age in identical patches.
function steel(shader) {
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <map_fragment>',
      `
    vec4 panel = texture2D(map,vMapUv);
    float cloud = texture2D(map,mat2(.237,.14,-.14,.237)*vMapUv).a;
    float wear = cloud-.5 + (panel.a-.5)*.52;
    vec2 margins = .5-abs(fract(vMapUv)-.5);
    float tread = smoothstep(.02,.04,margins.x)*smoothstep(.05,.07,margins.y);
    float distant = smoothstep(.004,.016,length(fwidth(vMapUv)));
    panel.rgb = mix(panel.rgb, vec3(.5,.5,.6), tread*distant);
    float patina = smoothstep(.12,.41,-wear+.15*(.6-panel.b));
    diffuseColor.rgb *= panel.b*panel.b*2.72 * (1.+1.27*wear);
    diffuseColor.rgb *= mix(vec3(1.),vec3(1.42,.8,.53),patina);
   `,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `
    float roughnessFactor = clamp(roughness - .5*wear + .3*(.6-panel.b),.48,.85);
   `,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `
    normal = normalize(tbn * vec3(panel.rg*2.-1.,1.));
   `,
    )
}

export function decking(group, map, keep = (_, paint) => paint()) {
  if (map.id !== 'spillway' && map.id !== 'highline') return
  const { inner, outer, flat, top } = map.deck
  const geometry = new T.BufferGeometry()
  // Bake world positions for the shared light volume. Stay below both
  // the contact shadow at +1 mm and the raised safety markings.
  const positions = [],
    uv = [],
    indices = []
  for (const s of [-1, 1]) {
    const i = positions.length / 3
    for (const z of [-flat, flat])
      for (const x of [inner, outer]) {
        positions.push(s * x, top + 0.0005, s * z)
        uv.push((x === inner ? 0 : 3) + s * 4, (z + flat) / 2 + s * 5)
      }
    indices.push(i, i + 2, i + 1, i + 1, i + 2, i + 3)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const detail = keep('decking', plate)
  const material = new T.MeshStandardMaterial({
    map: detail,
    normalMap: detail,
    metalness: 0.36,
    roughness: 0.56,
    color: map.id === 'highline' ? 0x899da8 : 0x768990,
    polygonOffset: true,
    polygonOffsetUnits: -2,
  })
  material.onBeforeCompile = steel
  const mesh = new T.Mesh(geometry, material)
  // Match the batched steel name so lightVolume shades this mesh too.
  mesh.name = 'landscape • steel'
  mesh.receiveShadow = true
  group.add(mesh)
}
