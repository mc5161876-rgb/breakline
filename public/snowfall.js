import * as T from './three.js'
import { seeded } from './land-surface.js'

// The flakes share a single draw. Fade them out close to the lens so
// crossing the market never means a bright dot over the front sight.
export function snowfall(group) {
  const random = seeded(25621)
  const xyz = [],
    uv = [],
    index = [],
    seed = []
  for (let i = 0; i < 5450; i++) {
    const x = random() * 42 - 21,
      z = random() * 54 - 27,
      y = random() * 18
    const phase = random() * 6.283,
      width = 0.009 + 0.022 * random() ** 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      xyz.push(x, y, z)
      uv.push(u, v)
      seed.push(phase, width)
    }
    const n = i * 4
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(index)
  for (const [key, data, size] of [
    ['position', xyz, 3],
    ['uv', uv, 2],
    ['flake', seed, 2],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(data, size))
  const time = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time },
    vertexShader: `
      attribute vec2 flake;
      uniform float time;
      varying vec2 point;
      varying float opacity;
      void main() {
        float a=flake.x;
        vec3 p=position;
        p.y=mod(p.y-time*(.64+flake.y*18.+.16*sin(a)),18.);
        p.x+=.55*sin(a+time*.81+p.z*.34)+.65*sin(time*.39+position.y);
        p.z+=.46*cos(a*2.+time*.63);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float d=-eye.z;
        opacity=(.61+.17*sin(2.2*time+a))*smoothstep(.85,3.,d)
          *(1.-smoothstep(17.,32.,d))*smoothstep(0.,.4,p.y);
        point=uv*2.-1.;
        eye.xy+=point*vec2(.9,1.16)*max(flake.y,d*.0018);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 point;
      varying float opacity;
      void main(){
        gl_FragColor=vec4(.89,.956,1.,opacity*(1.-smoothstep(.02,1.,dot(point,point))));
      }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.name = 'Windblown powder'
  mesh.frustumCulled = false
  group.add(mesh)
  return (t) => {
    time.value = t
  }
}
