import * as T from './three.js'
import { rig } from './oilrig.js'

// The burner and stack outlets share the landscape clock. The wind carries
// the dark tips away from the aiming lanes. Quads stay upright in world
// space when viewed from the walkway and turn face-on from above.
export function offshorePlumes(scene, clock) {
  const stacks = rig.stacks.map((x) => [x, rig.crown + 3.94, -10.31])
  gasFlares(scene, clock, [[3.56, rig.top + 8.31, 43.12, 1]], stacks)
}

export function gasFlares(scene, clock, burners, stacks = []) {
  const geo = new T.BufferGeometry()
  const positions = [],
    uv = [],
    phases = [],
    idx = []
  function sprite(x, y, z, kind, phase, scale = 1) {
    const n = positions.length / 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      positions.push(x, y, z)
      uv.push(u, v)
      phases.push(kind, phase, scale)
    }
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  for (const [x, y, z] of stacks)
    for (let i = 0; i < 12; i++) sprite(x, y, z, 0, (i + 0.23 * x) / 12)
  for (const [x, y, z, s] of burners) {
    const phase = 0.184 * (x - 3.56)
    for (let i = 0; i < 18; i++) sprite(x, y + s * 2.1, z, 1, i / 18 + phase, s)
    for (let i = 0; i < 11; i++) sprite(x, y - s * 0.14, z, 2, i / 11 + phase, s)
    for (let i = 0; i < 21; i++) sprite(x, y, z, 3, i / 21 + phase, s)
    sprite(x, y + s * 0.84, z, 4, 0.5, s)
  }
  geo.setIndex(idx)
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('cycle', new T.Float32BufferAttribute(phases, 3))
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock },
    vertexShader: `
      uniform float clock;
      attribute vec3 cycle;
      varying vec2 loc;
      varying float source,t,seed;
      void main(){
        loc=uv*2.-1.;
        source=cycle.x;
        seed=cycle.y*75.381;
        bool hot=source>1.5;
        float speed=source<.5?.19:source<1.5?.137:source<2.5?1.24:1.14;
        t=fract(cycle.y+clock*speed);
        vec3 p=position;
        vec2 size;
        float a=sin(7.*t+seed),b=cos(4.*t+seed*.477);
        if(!hot) {
          float heat=source;
          size=vec2(.49+.34*heat+(.98+heat*1.14)*t)*(1.18+.24*a);
          p+=vec3(-t*t*(4.3+2.9*heat)+a*t*.79,t*(7.+heat*6.),b*.84*t-t*3.);
        } else if(source<2.5) {
          size=vec2(.74+t*2.46,.71+t*2.02)*(1.+.147*a);
          p+=vec3(.85*t*a-t*t*2.47,t*7.56,b*t*.78-1.03*t*t);
        } else if(source<3.5) {
          size=vec2(.017+.023*b,.09+.033*a);
          p+=vec3(a*t*1.4-2.9*t*t,t*(6.+b*2.7),b*t*1.4-t*t);
        } else size=vec2(3.34+.47*sin(clock*8.));
        vec4 centre=modelViewMatrix*vec4(mix(position,p,cycle.z),1.);
        centre.xy+=loc*size*cycle.z;
        gl_Position=projectionMatrix*centre;
      }
    `,
    fragmentShader: `
      uniform float clock;
      varying vec2 loc;
      varying float source,t,seed;
      float lattice(vec2 cell){
        vec3 p=fract(cell.xyx*vec3(.103,.117,.091));
        p+=dot(p,p.yzx+33.33);
        return fract((p.x+p.y)*p.z);
      }
      float noise(vec2 v){
        vec2 p=floor(v), f=fract(v);
        f=f*f*(3.-2.*f);
        return mix(mix(lattice(p),lattice(p+vec2(1.,0.)),f.x),
                   mix(lattice(p+vec2(0.,1.)),lattice(p+1.),f.x),f.y);
      }
      void main(){
        float r=length(loc);
        if(r>1.)discard;
        vec2 p=loc*2.+vec2(seed,clock*-.97);
        float n=.58*noise(p)+.29*noise(p*2.31)+.13*noise(p*5.67);
        float edge=1.-smoothstep(.12,1.,r);
        vec3 col;
        float alpha;
        if(source<1.5){
          col=mix(vec3(.023,.023,.027),vec3(.22,.223,.23),n*n);
          alpha=edge*smoothstep(0.,.17,t)*(1.-smoothstep(.36,1.,t))*(.25+.48*n);
        }else if(source<2.5){
          float heat=clamp(1.-t*.41-r*.62+(n-.47)*1.17,0.,1.);
          col=mix(vec3(1.57,.049,.002),vec3(3.36,.39,.063),smoothstep(.21,.78,heat));
          col=mix(col,vec3(5.,2.94,1.62),smoothstep(.52,.73,heat));
          alpha=smoothstep(.01,.13,t)*(1.-smoothstep(.6,1.,t))*edge*smoothstep(.02,.53,heat);
        }else if(source<3.5){
          col=vec3(2.1,.57,.048);
          alpha=edge*(1.-smoothstep(.62,1.,t));
        }else {
          col=vec3(3.1,.38,.019);
          alpha=.34*edge*edge;
        }
        gl_FragColor=vec4(col,alpha);
        #include <colorspace_fragment>
      }
    `,
  })
  const fx = new T.Mesh(geo, mat)
  fx.name = 'Gas flare and stack plumes'
  fx.frustumCulled = false
  fx.renderOrder = 3
  scene.add(fx)
}
