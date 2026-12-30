// The sleeve and forearm have different native UV charts. Both start at
// the glove and wrap once around the arm. Stay in these coordinates when
// the elbow flexes so the edge stitching follows the mirrored grip too.
const roles = {
  Samurai: 1,
  Executive: 2,
  Rapper: 3,
  Infantry: 4,
  Commando: 5,
  Ninja: 6,
  Elf: 7,
  Claus: 8,
  ChristmasElf: 9,
  Toymaker: 10,
  Beekeeper: 11,
  BoxKnight: 12,
}
export function sleeveArt(kit) {
  return roles[kit.role] ?? 0
}

// Select the pattern per draw so changing suits only changes uniforms.
// The existing cloth program supplies the wear map and physically lit finish.
const textile = `
  varying vec2 threadUV;
  uniform vec3 ink, weave, piping;
  uniform float sleeveStyle, sleevePart;
  float stitch(float d,float w) {
    float aa=max(.001,.5*fwidth(d));
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  float loop(float x) { return fract(x+.5)-.5; }
  vec3 embroidery(inout float roughness,inout float metal) {
    // Flint's second mesh is the rolled upper sleeve. Keep its ribbing
    // continuous in colour while the appliqués stay below the elbow.
    vec2 nap=texture2D(wear,threadUV*.58).rg-.5;
    if (sleevePart > 1.5) {
      vec3 base=sleeveStyle == ${roles.Rapper}. ? piping : weave;
      return base*(.93+.37*nap.x+.39*nap.y);
    }
    float u=threadUV.x;
    float circumference=mix(3.04+.174*u-.452*exp(-10.*u),1.688+.665*u,sleevePart);
    float v=(1.-threadUV.y)/circumference;
    u*=mix(1.,1.13,sleevePart);
    vec3 material=weave;
    float polished=0.;
    if (sleeveStyle == ${roles.Samurai}.) {
      // Overlapping lacquered rows with brass rims and crossed silk lacing.
      float t=fract((u-.064)*2.32);
      float row=(t-.5)*.431;
      float stripe=loop(10.*v)*.267;
      float binding=stitch(u-.153,.082);
      float edge=stitch(abs(row)-.174,.015);
      float stud=length(vec2(row-.106,stripe));
      float lace=stitch(abs(stripe)-abs(row)*.6,.013)*stitch(row,.114);
      float bottom=stitch(row,.129)*(1.-stitch(stripe,.09));
      material=mix(ink,weave,smoothstep(-.218,-.14,row));
      material*=1.27-.45*t-.29*bottom-.22*stitch(row-.13,.012);
      material=mix(material,ink,stitch(row,.134)*stitch(stripe,.09));
      material=mix(material,piping*.52,lace);
      material=mix(material,ink,binding);
      polished=max(max(edge,stitch(stud,.023)),stitch(u-.195,.019));
      material=mix(material,piping*(1.25+.32*stitch(row+.172,.009)),polished);
      roughness=.38+.16*nap.x;
    } else if (sleeveStyle == ${roles.Executive}.) {
      // Pleated ivory shirt, satin piping and an enamel cufflink between
      // the double-stitched wrist seam and the jacket pinstripes.
      float cloth=1.-smoothstep(.445,.466,u);
      float fold=stitch(loop(22.*v),.07);
      float cuff=stitch(u-.133,.007)+stitch(u-.154,.006)+stitch(u-.411,.012);
      vec2 at=vec2(u-.303,loop(v*4.)*.66);
      float disk=max(abs(at.y),abs(at.x))*.45+length(at)*.55;
      material=mix(weave,piping,fold*.2);
      material=mix(material,piping*(.77+.19*fold),cloth);
      material*=1.-.54*cuff-.5*stitch(u-.468,.033);
      polished=stitch(disk,.069);
      material=mix(material,vec3(.81,.49,.146),polished);
      material=mix(material,ink,stitch(disk,.049));
      material=mix(material,piping,stitch(abs(at.x)+abs(at.y),.027));
      material=mix(material,vec3(.77,.52,.2),stitch(u-.535,.008));
      roughness=.69+.22*nap.y;
    } else if (sleeveStyle == ${roles.Rapper}.) {
      // Ribbed varsity cuff. Double rows of piping and an appliqué star.
      float rib=stitch(u-.344,.266);
      float varsity=stitch(abs(u-.345)-.133,.046);
      float pleat=stitch(loop(60.*v),.22);
      material=mix(piping,weave,rib);
      material=mix(material,piping,varsity);
      material=mix(material,ink,stitch(abs(u-.345)-.062,.014));
      material*=1.-.19*pleat*rib-.37*stitch(u-.612,.023);
      vec2 xy=vec2(u-.896,loop(4.*v)*.726);
      float a=abs(mod(atan(xy.y,xy.x+.00001)+.628319,1.256637)-.628319);
      float star=length(xy)*(cos(a)+1.91*sin(a));
      material=mix(material,ink,stitch(star,.173));
      material=mix(material,weave,stitch(star,.149));
      material=mix(material,piping,stitch(star,.088));
      roughness=.82+.11*nap.y;
    } else if (sleeveStyle == ${roles.Infantry}.) {
      // Ripstop camouflage, velcro and a twin seam with spaced bar tacks.
      vec2 cell=floor(vec2(u*15.,v*42.));
      float camo=texture2D(wear,cell/116.).r;
      vec3 canvasColor=mix(ink,weave,smoothstep(.403,.418,camo));
      canvasColor=mix(canvasColor,piping,smoothstep(.588,.62,camo)*.74);
      float tape=stitch(u-.312,.139);
      float row=stitch(abs(u-.312)-.106,.008);
      material=mix(canvasColor,ink*1.12,tape);
      material=mix(material,piping,.84*row*stitch(loop(v*40.),.33));
      material=mix(material,weave,stitch(abs(loop(v*6.))-.222,.049)*tape);
      material*=1.-.34*stitch(abs(u-.312)-.145,.014);
    } else if (sleeveStyle == ${roles.Commando}.) {
      // The carrier's paired chevrons sewn onto padded webbing.
      float band=stitch(u-.31,.201);
      float panel=loop(4.*v)*.684;
      float rank=u-.259-abs(panel)*.67;
      float ribbon=stitch(abs(rank)-.05,.019)*stitch(panel,.205);
      float upper=stitch(loop(3.2*u),.075);
      material=mix(weave,ink,.31*upper);
      material=mix(material,ink,band);
      material=mix(material,piping*1.07,ribbon);
      material=mix(material,piping*.62,stitch(abs(u-.31)-.183,.006));
      material*=1.-.45*stitch(abs(panel)-.25,.014);
      roughness=.66+.16*nap.y;
    } else if (sleeveStyle == ${roles.Ninja}.) {
      // Lacquered knots on crossed sash bindings.
      float a=loop(1.8*u+3.*v);
      float b=loop(1.8*u-3.*v);
      float over=stitch(a,.137);
      float under=stitch(b,.128);
      material=mix(weave,ink,stitch(loop(6.*v),.17));
      material=mix(material,piping*.71,under);
      material*=1.-.49*stitch(abs(a)-.145,.028);
      material=mix(material,piping,over);
      material*=1.-.27*stitch(abs(a)-.111,.008)*over;
      polished=stitch(length(vec2(a,b)),.052);
      material=mix(material,vec3(.64,.41,.19),polished);
    } else if (sleeveStyle == ${roles.Elf}.) {
      // Scalloped leather bracer with raised leaves and a woven gold spine.
      float x=loop(v*6.)*.456;
      float t=u-.74+.12*cos(x*13.7);
      float leaf=length(vec2((abs(x)-.081)*2.1,loop((u+abs(x)*.84)*3.1)*.46));
      material=mix(weave,ink,stitch(t,.568));
      material=mix(material,weave,stitch(leaf,.096)*stitch(t,.39));
      polished=max(stitch(abs(t)-.524,.012),stitch(x,.009)*stitch(t,.52));
      polished=max(polished,stitch(leaf-.097,.009)*stitch(t,.39));
      material=mix(material,piping,polished);
      material*=1.-.45*stitch(abs(t)-.564,.021);
      roughness=.57+.16*nap.y;
    } else if (sleeveStyle == ${roles.Claus}.) {
      // Deep velvet with a broad cream pile cuff. Fine flecks break its edge.
      float pile=u-.41+nap.x*.123+nap.y*.033+.013*sin(v*64.);
      float fur=1.-smoothstep(-.012,.012,pile);
      material=mix(weave,ink,.48*stitch(pile-.04,.022));
      material=mix(material,piping*(.81+.67*nap.x),fur);
      roughness=mix(.54,.95,fur);
    } else if (sleeveStyle == ${roles.ChristmasElf}.) {
      // Fair Isle pines and a ribbed hem over knitted wool.
      float tree=abs(loop(v*9.))*.282;
      float chevron=u-.446-tree*1.083;
      float pine=stitch(chevron,.026);
      pine=max(pine,stitch(chevron+.073,.025)*stitch(tree,.083));
      pine=max(pine,stitch(tree,.016)*stitch(u-.526,.094));
      float trim=stitch(abs(u-.442)-.214,.013);
      material=mix(weave,ink,stitch(u-.442,.189));
      material=mix(material,piping,max(pine,trim));
      material*=1.-.196*stitch(loop(49.*v),.19);
    } else if (sleeveStyle == ${roles.Toymaker}.) {
      // Ribboned cream sleeves, each button resembling a small brass gear.
      float band=stitch(u-.375,.163);
      vec2 p=vec2(u-.375,loop(v*5.)*.481);
      float corner=atan(p.y,p.x+.00001)*9.;
      float disc=length(p);
      float teeth=stitch(disc,.091+.013*cos(corner));
      polished=teeth*(1.-stitch(disc,.044));
      material=mix(weave,ink,band);
      material=mix(material,vec3(.31,.032,.029),stitch(abs(u-.375)-.134,.012));
      material=mix(material,piping,max(polished,stitch(disc,.017)));
      material*=1.-.32*stitch(abs(u-.375)-.171,.014);
    } else {
      // Two different sporting trims shared by the legacy outfits.
      float axis=sleeveStyle == ${roles.BoxKnight}. ? u-.343+.045*cos(v*12.566) : u-.32;
      float band=stitch(axis,.177);
      float rail=stitch(abs(axis)-.122,.018);
      float stripes=stitch(loop(v*15.-u*2.17),.238)*stitch(axis,.065);
      material=mix(weave,ink,band);
      material=mix(material,piping,max(rail,stripes));
      material*=1.-.33*stitch(abs(axis)-.19,.009);
    }

    roughness=mix(roughness,.28,polished);
    metal=mix(metal,.42,polished);
    return material*(.97+.36*nap.x+.24*nap.y)*(.74+.26*smoothstep(.07,.18,u));
  }
`

export function stitchedSleeve(shader, style, name) {
  shader.uniforms.sleeveStyle = { value: style }
  shader.uniforms.sleevePart = { value: /shirt/.test(name) ? 2 : Number(/Forearm/.test(name)) }
  shader.vertexShader =
    'varying vec2 threadUV;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nthreadUV=uv;')
  shader.fragmentShader = shader.fragmentShader
    .replace('void main()', textile + 'void main()')
    .replace(
      '#include <lights_physical_fragment>',
      'diffuseColor.rgb=embroidery(roughnessFactor,metalnessFactor);\n#include <lights_physical_fragment>',
    )
}
