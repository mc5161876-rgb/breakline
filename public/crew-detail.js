// The head moves with the torso. Measure each pair on the unposed mesh,
// in millimetres, so a turn or a change of dye cannot shift the gaze.
// Left and right x, height, depth, iris radius, half opening, iris colour.
const eyes = {
  rifle: [62, -3.5, 1632, -184, 6.2, 3.7, 0x516056],
  squad: [53, -11, 1646, -170, 6.5, 4.8, 0x674232],
  tee: [43.5, -27, 1660, -204, 6.6, 4.6, 0x634733],
  athlete: [50.5, -21.5, 1617.5, -159, 9.2, 8, 0x533220],
  race: [51.5, -18, 1641, -178, 6, 4, 0x593d25],
  pool: [51, -18, 1634.5, -164, 6.7, 5.4, 0x54352b],
  shogun: [72.5, 12, 1592, -164, 5, 3.6, 0x4e3021],
  ronin: [44.5, -23, 1632.5, -152, 5.7, 4, 0x5b3a28],
  shinobi: [53, -12.5, 1632, -165, 5.5, 3.4, 0x573427],
  shadow: [52.5, -15, 1607.5, -152, 6.5, 4.6, 0x654433],
  contract: [69, 8, 1625.5, -179, 5.9, 4.6, 0x674530],
  broker: [56, -14.5, 1640, -181, 6.6, 4.9, 0x65513b],
  ranger: [39, -25.5, 1663, -177, 5.8, 3.4, 0x624834],
  quiver: [51, -17, 1630, -167, 6.2, 4.5, 0x526448],
  harvest: [76.5, 5, 1665.5, -184, 9.9, 9.8, 0x52321e],
  field: [52.5, -25, 1644.5, -140, 10, 9.7, 0x633a24],
  santa: [56, -25.5, 1674, -162, 6.9, 4.8, 0x553b23],
  holly: [60, -34.5, 1648, -165, 6.4, 4.1, 0x795132],
  hammer: [70.5, -43, 1720, -196, 10, 6.5, 0x655337],
  wrench: [45, -22, 1656, -187, 6, 4.2, 0x6a543d],
  pine: [46.5, -19.5, 1660.5, -142, 6, 5, 0x486453],
  berry: [61, -16.5, 1661, -134, 7.2, 5.3, 0x502a20],
}
eyes.sprint = eyes.race

export function eyeFit(id) {
  return eyes[id]
}

// Use the painted socket and lid rather than a second mesh. The eye detail
// fades to the original map at match distance, before a pupil is one pixel.
export const portraitDetail = `
uniform vec4 eyePair;
uniform vec2 aperture;
uniform vec3 iris;
vec3 portrait(vec3 pos, vec3 base) {
  vec3 mm=pos*1000.;
  float mid=.5*(eyePair.x+eyePair.y);
  float side=mm.x>mid?1.:-1.;
  vec2 uv=vec2(mm.x-(side>0.?eyePair.x:eyePair.y),mm.y-eyePair.z);
  float dz=abs(mm.z-eyePair.w);
  float pixel=max(.18,length(fwidth(uv)));
  float focus=1.-smoothstep(2.3,8.,pixel);
  if(focus<.001 || dz>30. || abs(uv.y)>78. || abs(uv.x)>43.) return base;
  vec2 q=uv/aperture;
  // The cheekbone catches warmth just below the outer corner. Keep the
  // bridge of the nose and forehead clear of the soft orbital shadow.
  float orbit=1.-smoothstep(.1,1.,length(uv/vec2(29.,17.)));
  float cheek=1.-smoothstep(.1,1.,length((uv-vec2(side*9.,-27.))/vec2(30.,22.)));
  vec3 c=base*(1.-orbit*.24+vec3(.013,-.026,-.027)*cheek);
  float curve=.15*q.x*q.x;
  float lid=abs(q.y+.10+curve*.4)+curve;
  float aa=clamp(pixel/aperture.y,.06,.65);
  float sclera=1.-smoothstep(.74-aa,.96+aa,lid);
  float line=abs(q.y+curve-.74);
  float lash=(1.-smoothstep(.05,.21+aa,line))*(1.-smoothstep(1.47,2.65,abs(q.x)));
  c*=1.-.44*lash;
  if(sclera>0.) {
    vec2 d=uv/aperture.x;
    float r=length(d);
    float spokes=sin(18.*atan(d.y,d.x+.0001)+r*3.);
    vec3 hazel=iris*(.57+.57*max(0.,-d.y)+.1*spokes)+.004;
    hazel=mix(hazel,vec3(.008,.005,.006),1.-smoothstep(.31,.46+aa*.4,r));
    hazel*=1.-.78*smoothstep(.64,.97,r);
    vec3 white=mix(c,vec3(.42,.39,.34),.23);
    vec3 eye=mix(hazel,white,smoothstep(.89-aa*.41,1.08+aa*.42,r));
    float light=1.-smoothstep(.072,.19+aa*.31,length(d-vec2(.286,.224)));
    eye+=vec3(.81,.91,1.)*light*(1.-smoothstep(.8,2.7,pixel));
    c=mix(c,eye,sclera*.78);
  }
  return mix(base,c,focus*(1.-smoothstep(12.,30.,dz)));
}
`
