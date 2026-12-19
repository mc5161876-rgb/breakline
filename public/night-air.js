import * as T from './three.js'
import { seeded } from './land-surface.js'

// Soft dust shafts under individual lights. Keep the volume local and faint
// so a sightline never acquires a screen-wide veil when the camera moves.
export function nightAir(group, manor) {
  const rand = seeded(812)
  const a = [],
    uv = [],
    colors = [],
    indices = []
  const shaft = (x, y, z, dx, dy, dz, r, width, color, strength) => {
    const shade = new T.Color(color)
    const start = a.length / 3
    const count = 12
    for (let j = 0; j <= count; j++) {
      const angle = (j / count) * Math.PI * 2
      for (const t of [0, 1]) {
        const scale = r + t * (width - r)
        a.push(
          x + t * dx + Math.cos(angle) * scale,
          y + t * dy,
          z + t * dz + Math.sin(angle) * scale,
        )
        uv.push(j / count, t)
        colors.push(shade.r, shade.g, shade.b, strength)
      }
      const n = start + j * 2
      if (j) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
    }
  }
  if (manor) {
    for (const s of [-1, 1]) {
      for (const z of [-10.6, 0, 10.6])
        shaft(s * 11.75, 4.94, z, -4.1 * s, -4.79, 1, 0.57, 1.52, 0x7babff, 0.078)
      shaft(0.32 * s, 1.32, 6.16, -0.32 * s, 3.1, -0.66, 0.32, 1.16, 0xff7837, 0.071)
    }
  } else {
    for (const s of [-1, 1]) {
      for (const z of [-18, -8.5, 8.5, 18])
        shaft(6 * s, 4.99, z, 0.24 * s, -4.7, 0, 0.37, 1.57, 0x7edacc, 0.048)
      shaft(0, 3.86, 12.45 * s, 0, -3.81, 1.1 * s, 0.6, 2.42, 0xff3723, 0.102)
    }
    shaft(-13, 3.72, -0.85, 0, -2.58, 0, 0.46, 1.17, 0xaefff7, 0.105)
    shaft(0, 4.02, 0, 0, -3.75, 0, 0.48, 1.5, 0x74dcff, 0.079)
    for (let i = 0; i < 14; i++)
      shaft(
        15.8 - rand() * 1.3,
        0.07,
        rand() * 11 - 5.5,
        -0.82,
        0.7 + rand() * 0.43,
        0.17,
        1.07,
        0.49,
        0xc1e0df,
        0.044,
      )
  }
  const g = new T.BufferGeometry()
  g.setIndex(indices)
  for (const [key, values, size] of [
    ['position', a, 3],
    ['uv', uv, 2],
    ['tint', colors, 4],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(values, size))
  const clock = { value: 0 }
  const mesh = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      depthWrite: false,
      forceSinglePass: true,
      uniforms: { clock },
      vertexShader: `
      attribute vec4 tint;
      varying vec4 vTint;
      varying vec3 p;
      varying float lengthwise;
      void main(){
        p=position; lengthwise=uv.y; vTint=tint;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float clock;
      varying vec4 vTint;
      varying vec3 p;
      varying float lengthwise;
      void main(){
        float t=clock*.45;
        float drift=.83+.095*sin(p.x*4.17+p.y*3.12+t)+.075*sin(p.z*5.2-p.x*1.8-t);
        float vertical=smoothstep(.0,.09,lengthwise)*(1.-smoothstep(.11,1.,lengthwise));
        float fade=smoothstep(.45,2.,distance(cameraPosition,p));
        gl_FragColor=vec4(vTint.rgb,vTint.a*drift*vertical*fade);
      }`,
    }),
  )
  mesh.name = 'Dust in lamplight'
  group.add(mesh)
  return (t) => {
    clock.value = t
  }
}
