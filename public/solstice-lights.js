import * as T from './three.js'
import { seeded } from './land-surface.js'

// A hull-fixed pool. Moving caustics are light, not displacement, so the
// waterline remains aligned with the ladder lips at every frame rate.
export function poolWater(group, geometry, clock) {
  const mat = new T.MeshStandardMaterial({ color: 0x32b9bc, roughness: 0.24, metalness: 0.17 })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.solarTime = clock
    shader.vertexShader =
      'varying vec3 tankPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n tankPoint=position;',
      )
    shader.fragmentShader =
      'uniform float solarTime; varying vec3 tankPoint;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      float t=solarTime*.83;
      vec2 p=vec2(tankPoint.x+.6*tankPoint.z,tankPoint.y+.27*tankPoint.z);
      p+=vec2(.095*sin(5.1*p.y+t*.68),.052*sin(4.7*p.x-t));
      float rays=.5+.5*cos(15.*p.x+5.*sin(p.y*2.+t*.94)+t*.7);
      float line=abs(sin(p.y*11.+.8*cos(p.x*5.+t)+rays*2.+t*.56));
      float light=1.-smoothstep(0.,.125,line);
      outgoingLight=outgoingLight*.59+vec3(.012,.163,.171)
          +vec3(.031,.145,.169)*(rays+rays*rays*light*2.3);
      #include <opaque_fragment>
    `,
      )
  }
  const water = new T.Mesh(geometry, mat)
  water.name = 'landscape • pool caustics'
  water.receiveShadow = true
  group.add(water)
}

// Four different schools behind the acrylic. Each fish is a small keeled
// mesh, with a hinged tail. Its bow turns through a narrow ellipse as the
// school changes direction. One draw, with the ship's reduced-motion clock.
export function schools(group, map, clock) {
  const rand = seeded(6203),
    pos = [],
    color = [],
    home = [],
    phase = [],
    indices = []
  const species = [0xffc249, 0xcde9f8, 0x153f51, 0x144567, 0xa5eceb]
  const tint = new T.Color()
  for (const b of map.boxes) {
    if (b.material !== 'aquarium') continue
    for (const s of [-1, 1]) {
      for (let i = 0; i < 28; i++) {
        const school = i % 3
        const x = b.x + s * (b.w / 2 - 0.14 - rand() * 0.046),
          y = 0.93 + 0.58 * school + (rand() - 0.5) * 0.417,
          z = (rand() - 0.5) * 2.62
        const size = 0.057 + 0.065 * rand(),
          speed = 0.235 + 0.079 * school,
          turn = school * 2.14 + s * 1.44 + 0.39 * rand()
        const base = pos.length / 3
        tint.set(species[i % species.length])
        for (const [a, u, v, shade] of [
          [0, 0, 1, 0.96],
          [0, 0.46, 0.03, 1.1],
          [0.29, 0, 0.12, 0.79],
          [0, -0.4, 0.03, 0.56],
          [-0.29, 0, 0.12, 0.95],
          [0, 0, -0.83, 0.8],
          [0, 0.62, -1.51, 1.03],
          [0, -0.58, -1.49, 0.9],
        ]) {
          pos.push(a * size, u * size, v * size)
          color.push(tint.r * shade, tint.g * shade, tint.b * shade)
          home.push(x, y, z)
          phase.push(speed, turn, size)
        }
        for (let j = 1; j <= 4; j++) {
          const next = (j % 4) + 1
          indices.push(base, base + j, base + next, base + 5, base + next, base + j)
        }
        indices.push(base + 5, base + 6, base + 7)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  for (const [key, data] of [
    ['position', pos],
    ['color', color],
    ['origin', home],
    ['cycle', phase],
  ])
    geometry.setAttribute(key, new T.Float32BufferAttribute(data, 3))
  geometry.setIndex(indices)
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 1.6, 0), 6.2)
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.solarTime = clock
    shader.vertexShader =
      'uniform float solarTime;attribute vec3 origin;attribute vec3 cycle;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      float t=solarTime*cycle.x+cycle.y;
      float course=1.57-1.57*tanh(6.*cos(t));
      float fin=step(position.z,-cycle.z)*cycle.z*.34*sin(26.*t);
      mat2 wheel=mat2(cos(course),-sin(course),sin(course),cos(course));
      vec3 transformed=position;
      transformed.xz=wheel*(position.xz+vec2(fin,0.));
      transformed+=origin+vec3(.024*cos(t),.119*sin(3.*t+origin.z),.902*sin(t));
    `,
      )
  }
  const fish = new T.Mesh(geometry, mat)
  fish.name = 'landscape • shoals'
  group.add(fish)
}
