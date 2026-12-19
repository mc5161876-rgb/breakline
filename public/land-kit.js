import { ridgeMap, ridgeFinish } from './ridge-finish.js'
import * as T from './three.js'
import { canvas, texture, surface, seeded } from './land-surface.js'

// Packed relief keeps the map count unchanged. Reuse Three's tangent
// frame and lighting. A second, oblique sample breaks up the broad repeats.
function weathering(shader) {
  if (shader.defines.LAND_EDGES) {
    shader.vertexShader =
      'attribute vec4 rim; varying vec4 margins;\n' +
      shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n margins=rim;')
    shader.fragmentShader = 'varying vec4 margins;\n' + shader.fragmentShader
  }
  shader.fragmentShader = shader.fragmentShader
    .replace(
      '#include <map_fragment>',
      `
      vec4 detail = texture2D(map,vMapUv);
      float weather = texture2D(map,mat2(.231,.117,-.117,.231)*vMapUv).a;
      float wear = (weather-.5)*1.45 + (detail.a-.5)*.77;
      float grit = detail.b;
      diffuseColor.rgb *= grit*grit * (vec3(1.0)+wear*vec3(.33,.43,.59));
    `,
    )
    .replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      #ifdef LAND_EDGES
        float edge = min(min(margins.x,margins.y),min(margins.z,margins.w));
        float bevel = 1.0-smoothstep(.002,.024,edge);
        float dust = 1.0-smoothstep(0.,.38,margins.y+.24*wear);
        float chip = bevel * smoothstep(.03,.14,.86-grit+.075*wear);
        diffuseColor.rgb *= 1.0 - dust*vec3(.21,.27,.33) - .09*bevel;
        diffuseColor.rgb += vec3(.28,.24,.2)*chip;
      #endif
    `,
    )
    .replace(
      '#include <roughnessmap_fragment>',
      `
      float roughnessFactor = clamp(roughness + .29*wear + .57*(.84-grit),.3,1.);
    `,
    )
    .replace(
      '#include <normal_fragment_maps>',
      `
      normal = normalize(tbn * vec3(detail.rg*2.0-1.0,1.0));
    `,
    )
}
const spans = { paving: 5.35, oak: 1.88, steel: 3.45, cast: 3.6, slab: 6.65 }

// Bake static scenery into indexed buffers grouped by surface. Projection in
// metres keeps individual tiles the same size on short and long walls.
export function kit(group, keep = (_, paint) => paint()) {
  const batches = new Map(),
    rand = seeded(1741)
  const cube = new T.BoxGeometry(),
    plane = new T.PlaneGeometry()
  const tube = new T.CylinderGeometry(0.5, 0.5, 1, 8)
  const point = new T.Vector3(),
    normal = new T.Vector3(),
    color = new T.Color()
  const transform = new T.Matrix4(),
    basis = new T.Matrix3(),
    scale = new T.Vector3()
  const rotation = new T.Quaternion(),
    axis = new T.Vector3(0, 1, 0)
  const signs = canvas(1024, 1024),
    labels = new Map()
  let frame = new T.Matrix4()
  function local(x, y, z, turn, draw) {
    const parent = frame
    frame = parent.clone().multiply(new T.Matrix4().makeRotationY(turn).setPosition(x, y, z))
    draw()
    frame = parent
  }
  function add(
    geo,
    x,
    y,
    z,
    w,
    h,
    d,
    tint,
    type = 'grain',
    angle = 0,
    pitch = 0,
    roll = 0,
    stamp = -1,
  ) {
    if (!batches.has(type))
      batches.set(type, { pos: [], norm: [], uv: [], rgb: [], idx: [], rim: [] })
    const { pos, norm, uv, rgb, idx, rim } = batches.get(type),
      start = pos.length / 3
    const { position, normal: n, uv: tex } = geo.attributes
    if (angle.isQuaternion) rotation.copy(angle)
    else rotation.setFromEuler(new T.Euler(pitch, angle, roll, 'YXZ'))
    transform.compose(point.set(x, y, z), rotation, scale.set(w, h, d)).premultiply(frame)
    basis.getNormalMatrix(transform)
    color.set(tint)
    const size = spans[type] ?? 4
    const separate = type === 'oak' || type === 'cast' || type === 'steel'
    const u0 = separate ? (transform.elements[12] * 0.37 + transform.elements[14] * 0.67) % 1 : 0
    const v0 = separate ? (transform.elements[13] * 0.47 + u0 * 0.38) % 1 : 0
    for (let i = 0; i < position.count; i++) {
      normal.fromBufferAttribute(n, i).applyNormalMatrix(basis)
      point.fromBufferAttribute(position, i).applyMatrix4(transform)
      pos.push(point.x, point.y, point.z)
      norm.push(normal.x, normal.y, normal.z)
      const light = geo === cube && position.getY(i) < 0 && h > 0.5 ? 0.76 : 1
      const vertex = geo.attributes.color
      if (vertex)
        rgb.push(color.r * vertex.getX(i), color.g * vertex.getY(i), color.b * vertex.getZ(i))
      else rgb.push(color.r * light, color.g * light, color.b * light)
      // Distances to each edge of the original face survive batching.
      if (type === 'cast' || type === 'steel') {
        if (geo === cube) {
          const a = n.getX(i) ? d : w,
            b = n.getY(i) ? d : h
          const u = tex.getX(i) * a,
            v = tex.getY(i) * b
          rim.push(u, n.getY(i) ? 1 : v, a - u, b - v)
        } else rim.push(1, 1, 1, 1)
      }
      if (stamp >= 0)
        uv.push(((stamp % 2) + tex.getX(i)) / 2, 1 - (Math.floor(stamp / 2) + 1 - tex.getY(i)) / 8)
      else if (type === 'oak' && geo === cube) {
        // Follow the long axis of the timber even for rotated shutters.
        const a = n.getX(i) ? d : w,
          b = n.getY(i) ? d : h
        const u = (tex.getX(i) * a) / size,
          v = (tex.getY(i) * b) / size
        if (b > a * 1.25) uv.push(v + u0, -u + v0)
        else uv.push(u + u0, v + v0)
      } else if (Math.abs(normal.y) > 0.68) uv.push(point.x / size + u0, -point.z / size + v0)
      else uv.push((Math.abs(normal.x) > 0.68 ? point.z : point.x) / size + u0, point.y / size + v0)
    }
    for (let j = 0; j < (geo.index?.count ?? position.count); j++)
      idx.push(start + (geo.index?.getX(j) ?? j))
  }
  function box(...args) {
    add(cube, ...args)
  }
  function pipe(a, b, r, tint, type = 'grain') {
    const v = new T.Vector3(...b).sub(new T.Vector3(...a))
    const h = v.length()
    add(
      tube,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r * 2,
      h,
      r * 2,
      tint,
      type,
      new T.Quaternion().setFromUnitVectors(axis, v.normalize()),
    )
  }
  function label(x, y, z, w, h, caption, tint = 0xfff4d6, turn = 0, pitch = 0) {
    if (!labels.has(caption)) {
      const slot = labels.size
      if (slot >= 16) throw new Error('Landscape label atlas is full')
      labels.set(caption, slot)
      signs.save()
      signs.translate((slot % 2) * 512 + 256, Math.floor(slot / 2) * 128 + 103)
      signs.fillStyle = 'white'
      signs.font = '900 112px Arial, sans-serif'
      signs.textAlign = 'center'
      signs.scale(465 / signs.measureText(caption).width, 1)
      signs.fillText(caption, 0, 0)
      signs.restore()
    }
    add(plane, x, y, z, w, h, 1, tint, 'sign', turn, pitch, 0, labels.get(caption))
  }
  function finish() {
    // Faded paint on the lettering, keeping the atlas silhouettes intact.
    const fade = seeded(314)
    signs.globalCompositeOperation = 'source-atop'
    signs.fillStyle = '#8b79643f'
    for (let i = 0; i < 4200; i++)
      signs.fillRect(1024 * fade(), 1024 * fade(), 1 + 3 * fade(), 0.5 + fade())
    signs.globalCompositeOperation = 'source-over'
    for (const [type, { pos, norm, uv, rgb, idx, rim }] of batches) {
      const geo = new T.BufferGeometry()
      for (const [key, data, count] of [
        ['position', pos, 3],
        ['normal', norm, 3],
        ['color', rgb, 3],
        ['uv', uv, 2],
      ])
        geo.setAttribute(key, new T.Float32BufferAttribute(data, count))
      if (rim.length) geo.setAttribute('rim', new T.Float32BufferAttribute(rim, 4))
      geo.setIndex(idx)
      const sign = type === 'sign',
        metal = type === 'steel'
      const ridge = type === 'trail' || type === 'granite'
      const map = ridge
        ? keep('ridge-' + type, () => ridgeMap(type))
        : sign
          ? texture(signs)
          : ['far', 'glass'].includes(type)
            ? null
            : keep(type, () => surface(type))
      const mat = new T.MeshStandardMaterial({
        map,
        vertexColors: true,
        roughness: metal ? 0.54 : type === 'oak' ? 0.74 : map?.isDataTexture ? 0.84 : 0.89,
        metalness: metal ? 0.21 : 0,
        alphaTest: sign ? 0.35 : 0,
      })
      if (ridge) ridgeFinish(mat, type, keep)
      if (map?.isDataTexture) {
        mat.normalMap = map
        if (rim.length) mat.defines.LAND_EDGES = 1
        mat.onBeforeCompile = weathering
      }
      if (type === 'sea') {
        mat.roughness = 0.34
        mat.bumpMap = map
        mat.bumpScale = 0.12
      }
      if (type === 'glass') {
        mat.transparent = true
        mat.opacity = 0.16
        mat.depthWrite = false
      }
      const mesh = new T.Mesh(geo, mat)
      mesh.name = 'landscape • ' + type
      mesh.castShadow = !sign && !['far', 'sea', 'glass'].includes(type)
      mesh.receiveShadow = type !== 'far'
      group.add(mesh)
    }
    batches.clear()
  }
  return { add, box, pipe, label, local, finish, rand, group, currentTransform: () => frame }
}
