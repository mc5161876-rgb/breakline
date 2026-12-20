import * as T from './three.js'
import { dyes, rimLight } from './outfit-gear.js'
import { paint } from './face-paint.js'
import { tones } from './wardrobe.js'
import { streetPalette } from './street-gear.js'

const colors = {
  Commando: [0x10191d, 0x273539, 0xafa679],
  Elf: [0x3e281a, 0x315945, 0xd7ab59],
  Tracker: [0x372119, 0x347368, 0xfa973e],
  Swimmer: [0x101b3d, 0x026697, 0xdaf633],
  Samurai: [0x201c29, 0x9c251e, 0xc9903f],
  Toymaker: [0x35221a, 0x28583a, 0xd1a954],
  DrDisrespect: [0x121218, 0xce142a, 0x1d191f],
  xQc: [0x101019, 0x622db2, 0xf2edff],
}

export function rolePalette(kit) {
  if (kit.role === 'Football' || kit.role === 'Rapper') return streetPalette(kit)
  const [pants, shirt, trim, accent] =
    kit.suit === 'Standard' && colors[kit.role] ? colors[kit.role] : dyes[kit.suit]
  return { pants, shirt, trim, accent: accent ?? trim }
}

// Anchor the tint to each asset's lit cheek, in sRGB. Preserve the
// relative values of the lips, eyelids, cheekbones, and baked shadows.
export const complexion = {
  tee: 0xbe8168,
  athlete: 0x975a3c,
  bomber: 0xeca487,
  street: 0xefa98c,
  broadcast: 0xb58372,
  track: 0xdbaa92,
  contract: 0xe79d81,
  broker: 0xdba28e,
  rifle: 0xbb8c82,
  squad: 0xc38a72,
  shinobi: 0xc6907d,
  shadow: 0xe3ab97,
  shogun: 0xdead6f,
  ronin: 0xcd9583,
  santa: 0xf1a98f,
  holly: 0xe59e84,
  hammer: 0xb7775a,
  wrench: 0xd68967,
  pine: 0xc98d78,
  berry: 0xcf8269,
  field: 0xf5a984,
  harvest: 0xf49673,
  quiver: 0xdcac9a,
  ranger: 0xe79874,
  pool: 0xedb49b,
  race: 0xbb765d,
  sprint: 0xbb755d,
}

const fabric = `
  varying vec3 goodSide, startPoint;
  uniform vec3 jersey,denim,edge,stitch,skinTone,natural;
  uniform float tanned,dipped,feminine;
  float stripe(float value,float radius) {
    return 1.-smoothstep(radius,radius+.002+fwidth(value),abs(value));
  }
  float pigment(vec3 rgb) {
    float r=rgb.r+.0001;
    float g=rgb.g/r;
    float b=rgb.b/r;
    return smoothstep(.032,.097,r)*smoothstep(.185,.33,g)*(1.-smoothstep(.71,.95,g))*
      smoothstep(.076,.146,b)*smoothstep(.023,.104,g-b);
  }
  vec3 swatch(vec3 albedo,vec3 tint,float scale){
    float value=dot(albedo,vec3(.28,.62,.1));
    float soft=pow(clamp(value*scale,.001,2.),.63);
    return tint*(.19+.78*soft);
  }
`

// Use a single shader for both sexes of a garment. Alternate dyes are
// uniforms, so cycling through colours never compiles another shader.
const cuts = {
  Infantry: `
    // Tan shoulder webbing has the same hue as a lit cheek. Restrict the
    // skin mask to the actual helmet opening and the narrow neck instead.
    bool neck = h>mix(1.452,1.477,feminine) && ax<.064 && abs(forward)<.075 &&
      src.r>mix(1.26,1.46,feminine)*src.g;
    bool head = h>1.528 && h<mix(1.68,1.707,feminine) && ax<.102 && forward>-.081;
    skin *= (neck || head) ? 1. : 0.;
    if (dipped>.5 && !neck && h<1.528) {
      float carrier = smoothstep(.094,.147,abs(forward)) * step(ax,.191) * step(.988,h);
      vec3 uniformColor=mix(jersey,denim,max(1.-step(.928,h),.58*carrier));
      dyed=mix(swatch(src,uniformColor,5.3),src,.076);
    }
  `,
  Football: `
    bool arm=ax>.218 && h>.86;
    if(feminine>.5 && forward<-.105 && h>1.305) { skin=0.; }
    else if(arm && h<1.365) {
      if(feminine>.5 && src.r>5.*src.g && src.r>5.*src.b && h<1.1) dyed=swatch(src,stitch,4.);
      else skin=1.;
    } else if(h<.462) dyed=swatch(src,jersey,6.);
    else if(h<.916) dyed=denim*(.84+.14*smoothstep(.01,.09,value));
    else if(h<1.52) {
      if(flesh>.3 && ax<.12 && h>1.416) skin=1.;
      else dyed=swatch(src,jersey,feminine>.5?4.:8.);
    }
    // Calibrate the warmer base texture to its own forehead and forearm.
    // Leave helmet trim, wrist tape and the ponytail out of the mask.
    if(feminine>.5 && tanned>.5) {
      bool face=h>1.51 && ax<.099 && forward>-.03;
      if(face || (arm && h<1.365 && src.r<5.*src.g)) {
        float warmth=src.g/(src.r+.001);
        exposed=smoothstep(.04,.11,src.r)*smoothstep(.09,.16,warmth)*
          (1.-smoothstep(.46,.83,warmth));
        reference=vec3(.285,.085,.021);
      }
    }
  `,
  Rapper: `
    if(feminine>.5 && forward<-.105 && h>1.413) { skin=0.; }
    else if(h<.149) dyed=swatch(src,edge,5.);
    else if(h<.79 || (ax<.241 && (h<.913 || (feminine>.5 && h<1.109 && value<.125)))) dyed=swatch(src,denim,27.);
    else if(ax>.208 && h>.82) dyed=swatch(src,edge,feminine>.5?4.:10.);
    else if(h<1.494) {
      bool chest=ax<.125 && h>1.248 && forward>-.023;
      if(chest && flesh>.65) skin=1.;
      else if(value>.36 && src.b*1.65>src.r) dyed=swatch(src,edge,1.46);
      else dyed=swatch(src,jersey,feminine>.5?4.:10.);
    }
  `,
  Commando: `
    vec3 brow=startPoint*1000.;
    bool face=abs(brow.x-18.)<78. && brow.y>1540. && brow.y<mix(1651.,1681.,feminine) && brow.z < -135.;
    if(!face) {
      skin=0.;
      float shadow=step(.90,h)*step(h,1.47)*step(.102,forward);
      dyed=swatch(src,mix(jersey,denim,shadow),6.2);
      if(h<.22 || (h>1.67 && ax>.060)) dyed*=.59;
    }
  `,
  Samurai: `
    if(feminine>.5 && h<1.494) {
      float red=step(.24,h)*step(h,1.40)*smoothstep(.022,.091,value);
      vec3 armor=mix(denim,jersey,red*.83);
      armor=mix(armor,edge,max(stripe(h-1.005,.007),smoothstep(.11,.25,src.r-src.b)));
      dyed=swatch(src,armor,5.);
    } else if(dipped>.5 && (skin<.1 || src.r>5.*src.g))
      dyed=swatch(src, src.r>3.*src.g?jersey:denim, 8.);
  `,
  Toymaker: `
    if(feminine>.5 && h<1.47) {
      bool arm=ax>.204 && h>.876;
      if(arm) dyed=swatch(src,vec3(.78,.67,.46),2.8);
      else if(ax<.114 && h>1.324 && flesh>.3) skin=1.;
      else {
        float pct=smoothstep(.015,.123,value);
        dyed=mix(swatch(src,denim,13.),swatch(src,jersey,8.),
          smoothstep(.148,.19,h)*max(pct,smoothstep(1.002,1.084,h)));
      }
    } else if(dipped>.5 && h<1.48 && ax<.218) dyed=swatch(src,h<.89?denim:jersey,6.);
    else if(ax>.216 && h>.88) skin=1.;
  `,
  Elf: `
    if((dipped>.5 || feminine<.5) && h<1.474) {
      if(feminine<.5 && h>1.382 && ax<.105) skin=1.;
      else dyed=swatch(src,(h<.93||value<.028)?denim:jersey,8.);
    }
  `,
  Farmer: `
    // In bind space both faces are inside the straw brim. Its lower rear
    // edge is the same height as the cheeks. Leave the brim, bandana,
    // braid and the work gloves on the hip out of uniform recolouring.
    float ratio=src.g/(src.r+.001);
    float blue=src.b/(src.g+.001);
    bool cheek=h<1.691 && ax<.122 && forward>-.046;
    bool forehead=ax<.079 && forward>.047 && forward<mix(.141,.098,feminine);
    bool face=h>1.513 && h<1.754 && (cheek || forehead);
    bool neck=h>mix(1.4,1.418,feminine) && h<=1.513 && ax<.084 &&
      abs(forward)<mix(.094,.060,feminine) && ratio>.18;
    bool wrist=h>.89 && ax>mix(.249,.241,feminine) &&
      h<mix(1.045+.61*(ax-.245),1.218,feminine) && ratio>.16;
    skin=0.;
    if(wrist || face || neck) {
      float straw=smoothstep(.37,.50,ratio)*(1.-smoothstep(.25,.46,blue));
      exposed=smoothstep(.07,.28,src.r)*smoothstep(.02,.11,ratio)*
        (1.-smoothstep(.58,.89,ratio))*(wrist?1.:1.-straw);
    } else if(dipped>.5 && h>.36 && h<1.51) {
      bool boot=h<.41 && blue<.91;
      bool copper=ratio>.22 && blue<.39;
      bool hair=feminine>.5 && p.x<-.043 && ax<.205 && h>1.25 && forward>.025 &&
        ratio>.036 && blue<.6;
      bool bib=feminine<.5 && ax<.167 && h>1.46;
      if(!hair && !bib && !copper && !boot) {
        float plaid = smoothstep(.93,1.43,src.r/(src.b+.001))*smoothstep(1.02,1.095,h);
        vec3 fresh=swatch(src,mix(denim,jersey,plaid),4.);
        dyed=mix(src,fresh,.89);
      }
    }
  `,
  Executive: `
    // The coat tails extend over the trousers. Cut both from matching
    // cloth and reserve the accent for the tie and silk pocket square.
    bool beard=feminine<.5 && h>1.488 && ax<.088 && forward>.038;
    bool neck=h>mix(1.488,1.363,feminine) && ax<.083 && src.r>1.36*src.g && value>.075;
    if(h<1.543) skin=neck?smoothstep(1.36,1.62,src.r/(src.g+.0001)):0.;
    if(!beard && !neck && dipped>.5 && h<1.543) {
      bool leather=h<.143 && (h<.05 || src.r>1.24*src.b);
      bool silk=feminine<.5 && h>.93 && h<1.488 && src.r>2.1*src.g && src.r>.023;
      if(silk) dyed=mix(src,swatch(src,edge,5.),.88);
      else if(!leather && value<.38) {
        vec3 wool=mix(jersey,denim,.32);
        dyed=mix(src,swatch(src,wool,mix(27.,18.,feminine)),.93);
      }
    }
  `,
  Claus: `
    // Match both coats by their deep red pile instead of brightness. Dark
    // velvet folds and the highlights on the nap belong to one garment.
    skin*=1.-smoothstep(.58,.734,src.g/(src.r+.001));
    if(h<1.478 && dipped>.5) {
      float velvet=1.-smoothstep(.073,.194,src.g/(src.r+.0001));
      bool trousers=h<mix(.821,1.012,feminine) && ax<.333;
      vec3 coat=trousers ? denim : jersey;
      dyed=mix(src,swatch(src,coat,mix(17.,34.,feminine)),velvet);
    }
  `,
  DrDisrespect: `
    if(h<1.515) {
      skin=0.;
      if(h<.958 && h>.219) {
        float cm=sin(54.*p.x+7.*sin(11.*p.y))+sin(59.*p.z+2.*sin(39.*h))
          +.67*cos(95.*h+13.*p.x)+.31*sin(210.*p.x+105.*h);
        vec3 camo=mix(vec3(.095,.084,.04),vec3(.214,.13,.063),step(.32,cm));
        camo=mix(camo,vec3(.034,.019,.015),step(1.12,cm));
        if(cm<-.82) camo=vec3(.011,.012,.015);
        if(h>.407 && h<.594 && forward>0.) camo=denim;
        dyed=swatch(src,camo,31.);
      } else {
        dyed=swatch(src,denim,31.);
        if(h<.034) dyed=jersey*.73;
      }
    }
  `,
  xQc: `
    if(h<1.512) {
      skin=0.;
      if(h<.939 && ax<.282) {
        dyed=swatch(src,denim,h<.611?2.2:18.);
      } else {
        dyed=swatch(src,jersey,ax>.274?2.12:3.32);
        float braid=stripe(forward-.011,.022)*smoothstep(.21,.24,ax);
        braid=max(braid,stripe(h-1.47+.42*max(0.,ax-.128),.016)*smoothstep(.075,.108,ax));
        dyed=mix(dyed,edge*.83,braid);
        if(ax>.43 && h<1.068) dyed*=.48;
      }
      if(h>1.500 && ax<.067 && flesh>.38) {skin=1.;dyed=src;}
    } else if(startPoint.z<-.117 && h>1.529) {
      // Soft shade beneath the eyes, and short stubble on the chin.
      vec3 mm=startPoint*1000.;
      float cheek=abs(mm.x-15.);
      float shadow=1.-smoothstep(.22,1.,length(vec2((cheek-30.)/29.,(mm.y-1632.)/11.)));
      float mouth=1.-smoothstep(.61,1.22,length(vec2(cheek/25.,(mm.y-1585.)/10.)));
      float beard=1.-smoothstep(1570.+.006*cheek*cheek,1611.+.006*cheek*cheek,mm.y);
      float grain=.46+.16*sin(mm.x*3.)*cos(mm.y*5.);
      dyed*=1.-flesh*(.21*shadow+(.127+grain*.12)*(1.-mouth)*beard);
    }
  `,
}

const casual = `
  if(dipped>.5 && h<1.484) {
    if(h>1.36 && ax<.116 && flesh>.45) skin=1.;
    else if(value>.47 && h>.188) dyed=mix(src,edge,.23);
    else {
      vec3 tint=(h<.928 && ax<.24)?denim:jersey;
      if(src.r>4.1*src.g && value>.024) tint=edge;
      dyed=mix(swatch(src,tint,6.),src,.105);
    }
  }
`

const water = `
  bool pool=SPORT;
  bool suit=false;
  skin=1.;
  float line=0.;
  if(feminine>.5) {
    bool bra=h>1.101 && h<1.509 && ax<.211 && src.b>.52*src.r;
    bool bottom=h<1.039 && h>.653 && ax<.232 && (value<.083 || src.r<src.b);
    bool belt=h>.848 && h<1.241 && ax<.188;
    suit=bra||bottom||belt;
    if(pool) {
      line=max(stripe(ax-.113+(h-1.041)*.194,.008),stripe(ax-.09+(h-1.041)*.194,.004));
      if(h<.868) line=stripe(ax-.161,.009);
    }
  } else {
    if (pool) {
      h=startPoint.y; ax=abs(startPoint.x);
      float rise=.754+.141*smoothstep(.022,.195,ax)-.057*smoothstep(.004,.14,startPoint.z);
      suit=h>rise && h<1.022;
      line=max(stripe(h-.991,.005),stripe(h-rise-.013,.007));
      line=max(line,stripe(h-.91+ax*.45,.011)*step(.141,ax));
      if (h<.986 && !suit) {
        float d=abs(abs(startPoint.x)-.147);
        float ao=1.-.28*smoothstep(.577,.802,h)*smoothstep(.086,.146,d);
        vec3 neutral=vec3(.52,.21,.106);
        dyed=mix(src*vec3(.725,.562,.445),neutral,smoothstep(.406,.532,h))*ao;
        src=dyed; flesh=pigment(src);
      } else if(!suit && h<1.14 && ax<.19) {
        float v=abs(.103-(h-1.023)*1.18-ax);
        float shade=1.-.082*(1.-smoothstep(.0,.04,v))+.014*sin(247.*p.x)*cos(203.*h);
        vec3 abdomen=vec3(.52,.21,.106)*shade;
        dyed=mix(abdomen,src,smoothstep(1.108,1.139,h));
        src=dyed; flesh=pigment(src);
      }
    } else {
      suit=h>.566 && h<1.08 && ax<.27 && (src.r>src.g*3.65 || value<.069 || h>.92);
      line=stripe(h-.969,.011);
    }
  }
  if(!pool && feminine<.5 && h<.276) {skin=0.;dyed=swatch(src,denim,9.);}
  if(suit) {
    skin=0.;
    vec3 panel=mix(denim,jersey,step(.01,sin(18.*h+ax*8.)));
    if(pool && feminine<.5) {
      panel=mix(denim,jersey,smoothstep(.065,.079,ax-.34*(h-.876)));
      value=.113+.034*sin(164.*h+ax*43.);
    }
    if(!pool) {
      float thread=sin((p.x+abs(fract(h*32.)-.5)*.016)*213.)*sin(201.*h);
      panel=mix(denim,jersey,step(.22,thread));
      line=step(.73,sin(h*156.+2.*abs(sin(65.*p.x))));
    }
    dyed=mix(panel,edge,line)*clamp(value*2.4+.68,.38,1.11);
  }
`
cuts.Swimmer = water.replace('SPORT', 'true')
cuts.Tracker = water.replace('SPORT', 'false')

export function cloth(body, kit) {
  const key = [kit.role, kit.skin, kit.suit, kit.markings].join('/')
  if (body.variants.has(key)) return body.variants.get(key)
  const m = body.material.clone()
  const { shirt, pants, trim, accent } = rolePalette(kit)
  const tribe = kit.role === 'Tracker'
  const tint = tones[kit.skin]
  const cut = cuts[kit.role] ?? casual
  m.name = kit.role + ' | ' + kit.sex
  m.userData.cloth = kit.suit
  m.customProgramCacheKey = () => 'crew-3-' + (cut === casual ? 'classic' : kit.role)
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      jersey: { value: new T.Color(shirt) },
      denim: { value: new T.Color(pants) },
      edge: { value: new T.Color(trim) },
      stitch: { value: new T.Color(accent) },
      natural: { value: new T.Color(complexion[body.id] ?? 0xde9977) },
      skinTone: { value: new T.Color(tint ?? 0xffffff) },
      tanned: { value: Number(!!tint) },
      dipped: { value: Number(kit.suit !== 'Standard') },
      feminine: { value: Number(kit.sex === 'Female') },
    })
    if (tribe)
      shader.uniforms.motif = {
        value: Math.max(0, ['None', 'Ember', 'River', 'Dusk'].indexOf(kit.markings ?? 'Ember')),
      }
    shader.vertexShader =
      'attribute vec3 _pattern; varying vec3 goodSide, startPoint;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        startPoint=position;
        goodSide=_pattern*vec3(1.4,.8,2.12)-vec3(.7,.4,0.);
      `,
      )
    shader.fragmentShader =
      fabric +
      (tribe ? paint : '') +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      {
        vec3 src=diffuseColor.rgb, dyed=src, p=goodSide;
        float h=p.z, ax=abs(p.x), forward=p.y;
        float value=dot(src,vec3(.28,.62,.10));
        float flesh=pigment(src), exposed=0.;
        vec3 reference=natural;
        float skin=step(1.413,h)*step(ax,.166)*smoothstep(.032,.113,value);
        ${cut}
        if(tanned>.5 && (skin>.0 || exposed>.0)) {
          float warmth=src.g/(src.r+.001);
          float rose=src.b/(src.r+.001);
          float inside=smoothstep(.122,.235,warmth)*(1.-smoothstep(.69,.88,warmth));
          inside*=smoothstep(.069,.142,rose)*(1.-smoothstep(.56,.78,rose));
          float brow=smoothstep(.028,.114,src.r);
          float mid=mix(1.15,.84,smoothstep(.09,.87,skinTone.r));
          vec3 adjusted=mid*skinTone*pow(clamp(dyed/reference,.001,2.5),vec3(.86));
          adjusted*=mix(vec3(1.),vec3(1.028,.94,.94),smoothstep(.47,.84,skinTone.r));
          float coverage=max(exposed,skin*max(flesh,brow*inside));
          dyed=mix(dyed,max(adjusted,vec3(.001)),coverage);
        }
        diffuseColor.rgb=${tribe ? 'paintFace(startPoint,dyed,feminine)' : 'dyed'};
      }
    `,
      )
  }
  rimLight(m)
  body.variants.set(key, m)
  return m
}
