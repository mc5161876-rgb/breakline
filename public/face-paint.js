// A mask on the unposed facial surface follows the actual face through
// aiming, falls, replays and the podium. All motifs are original.
export const paint = `
uniform float motif;
float strokeBand(float d,float halfWidth) {
  return 1.-smoothstep(halfWidth-.2,halfWidth+.42+fwidth(d),abs(d));
}
float pigmentSpot(vec2 p,float radius) {
  float d=length(p);
  return 1.-smoothstep(radius-.6,radius+.25+fwidth(d),d);
}
float tile(vec2 p,vec2 size) {
  float d=dot(abs(p)/size,vec2(1.));
  return 1.-smoothstep(.85,1.+fwidth(d),d);
}
vec3 paintFace(vec3 pos, vec3 base, float female) {
  vec3 mm=pos*1000.;
  float x=mm.x-16.;
  float y=mm.y-mix(1644.,1629.,female);
  float side=abs(x);
  if(motif<.5 || mm.z> -113. || side>104. || y < -119. || y>83.) return base;
  // Small variations in pigment density, with dry, broken brush edges.
  float grain=sin(y*2.32+x*1.57)*sin(y*.74-x*1.99);
  float drag=sin(x*.44+.41*sin(y*.69))+.6*sin(y*.7-x*.3)+.16*grain;
  vec3 ground=vec3(.39,.035,.013), border=vec3(.98,.795,.54);
  float area=0., trim=0., low=0.;
  if(motif<1.5){
    float cheek=y+28.-side*(.165+female*.042)+1.9*cos(side*.13)+.6*drag;
    area=strokeBand(cheek,10.+.058*side)*smoothstep(11.,21.,side);
    low=strokeBand(cheek+14.4,2.1)*smoothstep(14.,28.,side);
    float stripe=abs(fract((side-6.)/11.)-.5)*11.;
    trim=strokeBand(cheek+.8,4.1)*strokeBand(stripe,1.45)*smoothstep(17.,24.,side);
    area=max(area,tile(vec2(x,y-41.),vec2(10.,28.)));
    trim=max(trim,tile(vec2(x,y-44.),vec2(4.5,11.)));
    trim=max(trim,pigmentSpot(vec2(side-16.,y-42.),2.4));
    trim=max(trim,strokeBand(x,3.3)*strokeBand(y+95.,10.));
  }else if(motif<2.5) {
    ground=vec3(.007,.21,.217);border=vec3(.65,.97,.905);
    float cheek=y+16.+13.*sin(.058*side-.8)+9.*cos(.031*side)+.7*drag;
    area=strokeBand(cheek,10.)*smoothstep(12.,18.,side);
    trim=strokeBand(cheek-10.,1.85)*smoothstep(12.,21.,side);
    low=strokeBand(cheek+7.,2.)*smoothstep(14.,19.,side);
    area=max(area,strokeBand(y-39.-abs(x)*.32,7.));
    trim=max(trim,strokeBand(y-28.-abs(x)*.32,1.6));
    trim=max(trim,pigmentSpot(vec2(side-31.,cheek+19.),3.));
    trim=max(trim,pigmentSpot(vec2(side-41.,cheek+19.),2.));
  }else{
    ground=vec3(.014,.012,.023);border=vec3(1.,.47,.046);
    float cheek=y+41.-side*.33+.77*drag;
    area=smoothstep(14.,21.,side)*strokeBand(cheek,9.+.114*side);
    trim=max(tile(vec2(side-32.,cheek),vec2(6.2,10.)),tile(vec2(side-48.,cheek),vec2(4.3,8.)));
    trim=max(trim,tile(vec2(side-61.,cheek),vec2(3.,6.)));
    area=max(area,strokeBand(y-47.+.23*side,9.));
    trim=max(trim,tile(vec2(x,y-47.),vec2(8.,7.)));
    trim=max(trim,strokeBand(side-6.,1.5)*strokeBand(y+96.,10.));
  }
  float under=1.-smoothstep(-150.,-115.,mm.z);
  float face=(1.-smoothstep(68.,84.,side))*(1.-female*smoothstep(21.,38.,y)*smoothstep(44.,58.,side));
  float light=.55+clamp(dot(base,vec3(.55,.45,.25)),.08,.63);
  vec3 colors=mix(ground,vec3(.018,.009,.012),low);
  colors=mix(colors,border,trim);
  return mix(base,colors*light,under*face*max(max(trim,area),low)*(.91+.08*grain));
}
`
