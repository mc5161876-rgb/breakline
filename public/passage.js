import * as T from './three.js'

// Camera, server and collision all stay in vessel coordinates. The ocean
// travels aft at cruising speed, splitting at the bow and churning astern.
export function passage(group, map) {
  const cargo = map.id === 'freighter'
  const clock = { value: 0 }
  const surface = new T.ShaderMaterial({
    uniforms: {
      clock,
      beam: { value: cargo ? 14.6 : 12.45 },
      bow: { value: cargo ? 35 : 38 },
      cargo: { value: cargo },
    },
    vertexShader: `
   varying vec3 world;
   uniform float clock;
   uniform bool cargo;
   void main(){
    world=position;
    float a=position.x, b=position.z-clock*(cargo?6.2:9.1);
    world.y+=.17*sin(.82*a+.37*b)+.135*sin(b*.78-a*.39+clock*.67)+.053*sin(1.7*b+clock*.2);
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
   }`,
    fragmentShader: `
   varying vec3 world;
   uniform float clock,beam,bow;
   uniform bool cargo;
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
     vec2 q=p-vec2(0.,clock*(cargo?6.2:9.1));
     vec3 v=normalize(cameraPosition-world);
     float n=sea(q*vec2(.53,1.04)+.5*sin(q.yx*.93+clock*.45));
     float r=sea(vec2(.46*q.x,.65*q.y)+n*2.);
     float f=pow(1.-max(.0,v.y),3.);
     vec3 sky=cargo?vec3(.25,.37,.49):vec3(.51,.39,.45);
     vec3 water=mix(vec3(.009,.041,.068),vec3(.012,.22,.263),n*r*1.6);
     water=mix(water,sky,f*.69);
     vec3 normal=normalize(vec3((n-.5)*.53,1.,(r-.5)*.65));
     vec3 sun=normalize(cargo?vec3(-.75,.63,-.4):vec3(-.82,.32,-.53));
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
     float foam=smoothstep(.42,.93,churn+.44*wake)*min(1.,wake*1.7);
     water=mix(water,vec3(.73,.92,1.),foam);
     vec3 fog=cargo?vec3(.4,.54,.67):vec3(.86,.53,.39);
     water=mix(water,fog,smoothstep(48.,127.,distance(cameraPosition,world)));
     gl_FragColor=vec4(water,1.);
     #include <colorspace_fragment>
   }`,
  })
  const geo = new T.PlaneGeometry(320, 320, 208, 208)
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, -2.5, 0)
  const ocean = new T.Mesh(geo, surface)
  ocean.name = 'Bow waves and stern wash'
  group.add(ocean)
  return (t) => {
    clock.value = t
  }
}
