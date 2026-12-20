import * as T from './three.js'

// Camera, server and collision all stay in vessel coordinates. The ocean
// travels aft at cruising speed, splitting at the bow and churning astern.
export function passage(group, map) {
  const rig = map.id === 'oilrig'
  const cargo = map.id === 'freighter' || rig
  const clock = { value: 0 }
  const surface = new T.ShaderMaterial({
    uniforms: {
      clock,
      rig: { value: rig },
      beam: { value: cargo ? 14.6 : 12.45 },
      bow: { value: cargo ? 35 : 38 },
      cargo: { value: cargo },
    },
    vertexShader: `
   varying vec3 world;
   uniform float clock;
   uniform bool cargo,rig;
   void main(){
    world=position;
    float a=position.x, b=position.z-clock*(rig?1.23:cargo?6.2:9.1);
    world.y+=.17*sin(.82*a+.37*b)+.135*sin(b*.78-a*.39+clock*.67)+.053*sin(1.7*b+clock*.2);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
    fragmentShader: `
   varying vec3 world;
   uniform float clock,beam,bow;
   uniform bool cargo,rig;
   float hash(vec2 p){
     vec3 v=fract(p.xyx*vec3(.103,.117,.098));
     v+=dot(v,v.yzx+31.32);
     return fract((v.x+v.y)*v.z);
   }
   float noise(vec2 p){
     vec2 i=floor(p),f=fract(p);
     f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
   }
   float sea(vec2 q){
     return .55*noise(q)+.28*noise(q*2.82)+.17*noise(q*5.43);
   }
   void main(){
     vec2 p=world.xz;
     vec2 q=p-vec2(0.,clock*(rig?1.23:cargo?6.2:9.1));
     vec3 v=normalize(cameraPosition-world);
     float n=sea(q*vec2(.53,1.04)+.5*sin(q.yx*.93+clock*.45));
     float r=sea(vec2(.46*q.x,.65*q.y)+n*2.);
     float f=pow(1.-max(.0,v.y),3.);
     vec3 sky=cargo?vec3(.25,.37,.49):vec3(.51,.39,.45);
     vec3 water=mix(vec3(.009,.041,.068),vec3(.012,.22,.263),n*r*1.6);
     if (rig) {
       water=mix(vec3(.017,.035,.058),vec3(.053,.077,.118),n*r*1.7);
       sky=vec3(.181,.268,.4);
     }
     water=mix(water,sky,f*.69);
     vec3 normal=normalize(vec3((n-.5)*.53,1.,(r-.5)*.65));
     vec3 sun=normalize(rig?vec3(-.76,.58,.5):cargo?vec3(-.75,.63,-.4):vec3(-.82,.32,-.53));
     float gloss=max(0.,dot(reflect(-v,normal),sun));
     water+=(cargo?vec3(.9,.92,.96):vec3(1.5,.56,.21))*(.46*pow(gloss,60.)+2.*pow(gloss,280.));
     float aft=p.y+bow;
     float dx=abs(p.x);
     float side=beam*sqrt(smoothstep(0.,11.,aft))+.087*max(0.,aft-6.);
     float churn=n*.51+r*.49;
     float wake=1.-smoothstep(.0,1.9+.062*max(aft,0.),abs(dx-side+2.*(churn-.5)));
     wake*=smoothstep(-.4,3.,aft)*(1.-smoothstep(62.,117.,aft));
     float stern=smoothstep(26.,34.,p.y)*(1.-smoothstep(33.,107.,p.y));
     wake+=stern*(1.-smoothstep(.46,1.,dx/(beam+.15*max(0.,p.y))))*.78;
     if (rig) {
       // White water banks up on the waveward face of each stationary leg.
       vec2 offset = abs(p) - vec2(12.91,13.32);
       wake=1.-smoothstep(.3,3.4,length(offset)+.62*sin(clock+offset.y));
       wake+=.139*smoothstep(.645,.96,churn);
       float shade=1.-smoothstep(14.,20.,max(abs(p.x+1.5),abs(p.y-2.)));
       vec2 rib = (p-vec2(20.63,3.65))/vec2(1.52,3.17);
       float hull = length(rib);
       wake += .29*(1.-smoothstep(.06,.35,abs(hull-.98)));
       float mooring=1.-smoothstep(0.,1.,max(abs(p.x-15.57)-3.3,abs(p.y-3.8)-8.1));
       water*=1.-.63*shade;
       water*=1.-.55*max(mooring,1.-smoothstep(.91,1.39,hull));
       // A broken reflection below the flare. Elongate the highlight
       // towards a low camera and split it across individual wavelets.
       vec2 flare=vec2(3.56,43.12);
       float t=clamp((cameraPosition.y-world.y)/max(.01,34.+cameraPosition.y-world.y),0.,1.);
       vec2 mirror=mix(cameraPosition.xz,flare,t);
       vec2 ripple=p-mirror+vec2((n-.5)*3.8,(r-.5)*4.3);
       float fire=1.-smoothstep(.4,3.85,length(ripple));
       water+=vec3(.82,.238,.037)*fire*fire*smoothstep(.21,.68,churn)*t;
     }
     float foam=smoothstep(.42,.93,churn+.44*wake)*min(1.,wake*1.7);
     water=mix(water,vec3(.73,.92,1.),foam);
     vec3 fog=rig?mix(vec3(.154,.217,.3),vec3(.036,.057,.095),smoothstep(.01,.35,v.y)):cargo?vec3(.4,.54,.67):vec3(.86,.53,.39);
     water=mix(water,fog,smoothstep(rig?73.:48.,rig?147.:127.,distance(cameraPosition,world)));
     gl_FragColor=vec4(water,1.);
     #include <colorspace_fragment>
   }`,
  })
  const geo = new T.PlaneGeometry(rig ? 420 : 320, rig ? 420 : 320, 208, 208)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, rig ? (map.sea?.level ?? -6.75) : -2.5, 0)
  // Water travels in the shader. Remove the grid cells inside the
  // Solstice hull for the actual waves and the CPU's surface probes.
  if (!cargo) {
    const cells = geo.index.array
    let n = 0
    for (let i = 0; i < cells.length; i += 6) {
      const x = (i / 6) % 208,
        z = Math.floor(i / (6 * 208))
      if (x >= 97 && x < 111 && z >= 93 && z < 115) continue
      for (let j = 0; j < 6; j++) cells[n++] = cells[i + j]
    }
    geo.setIndex(new T.BufferAttribute(cells.slice(0, n), 1))
  }
  const ocean = new T.Mesh(geo, surface)
  ocean.name = rig ? 'Platform tide' : 'Bow waves and stern wash'
  group.add(ocean)
  return (t) => {
    clock.value = t
  }
}
