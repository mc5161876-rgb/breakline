import * as T from './three.js'
import { dyes, rimLight } from './outfit-gear.js'
import { eyeFit, portraitDetail } from './crew-detail.js'
import { paint } from './face-paint.js'
import { tones } from './wardrobe.js'
import { streetPalette } from './street-gear.js'

const colors = {
  Infantry: [0x373d29, 0x69714a, 0xeab361],
  Commando: [0x111d29, 0x294149, 0x87dcc8],
  Ninja: [0x161b29, 0x282f48, 0xb22430],
  Elf: [0x402c20, 0x1b624f, 0xd7ab59],
  Tracker: [0x3b231d, 0x14645c, 0xe98b3e],
  Swimmer: [0x071932, 0x007da6, 0x65f7dc],
  Samurai: [0x201e2b, 0x8f1923, 0xbf8039],
  Toymaker: [0x184842, 0x9f4124, 0xf6c161],
  Claus: [0x530d1a, 0x9e1123, 0xf4c76d],
  ChristmasElf: [0x144335, 0x226747, 0xffc15d],
  DrDisrespect: [0x161920, 0xad1528, 0x1d191f],
  xQc: [0x17162b, 0x50329b, 0xe4def5],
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
  // Fold shadows and the finer weave travel with the cut, even where a
  // jacket wraps across a UV seam. Fade the threads below pixel scale.
  float twill(vec3 p) {
    vec2 yarn=vec2(p.x+.59*p.y,p.z-.37*p.y);
    float diagonal=dot(yarn,vec2(1070.,-821.));
    float warp=dot(yarn,vec2(413.,583.));
    float visibility=1.-smoothstep(1.4,4.,fwidth(diagonal)+fwidth(warp));
    return (sin(diagonal)*.1+cos(warp)*.043)*visibility;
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
    // Separate the webbing from the camouflage in the original garment
    // coordinates. Fade at the shoulders and hips so folds stay continuous.
    bool hair = feminine>.5 && h>1.50 && forward<-.038 && src.b>.58*src.g && src.r>1.24*src.g;
    if (!neck && !head && !hair) {
      float plate=smoothstep(.065,.124,abs(forward))*(1.-smoothstep(.162,.228,ax));
      float belt=1.-smoothstep(.045,.083,abs(h-1.015));
      float vest=max(plate,belt)*(1.-smoothstep(1.423,1.502,h))*smoothstep(.927,.985,h);
      float field=mix(.42,.73,smoothstep(.83,1.13,h));
      vec3 jacket=mix(denim,jersey,field);
      vec3 webbing=mix(denim,jersey,.08);
      if(dipped<.5) {
        jacket=jersey;
        webbing=vec3(.073,.074,.044);
      }
      vec3 tone=mix(jacket,webbing,vest);
      // Reinforced knee panels, heel and sole use the darker boot leather.
      float knee=length(vec2((ax-.12)*1.47,h-.505));
      float pad=(1.-smoothstep(.075,.106,knee))*smoothstep(.026,.069,forward);
      tone=mix(tone,denim*.52,max(.84*pad,1.-smoothstep(.168,.245,h)));
      if(h>1.53) tone=mix(denim,jersey,.41);
      float scale=mix(8.2,5.4,feminine);
      dyed=mix(swatch(src,tone,scale),src,dipped>.5?.055:.38);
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
    // Back the lower edge of the woven mask in shadow, including the
    // outer corners below the eyes when the head is viewed in profile.
    float temple=abs(brow.x-mix(29.,19.,feminine));
    bool face=temple<68. && brow.y>mix(1614.,1623.,feminine) && brow.y<mix(1651.,1681.,feminine) && brow.z < -135.;
    if(!face) {
      skin=0.;
      float body=smoothstep(.88,1.20,h)*(1.-smoothstep(1.395,1.58,h));
      float plate=body*smoothstep(.066,.138,abs(forward))*(1.-smoothstep(.154,.235,ax));
      float upper=smoothstep(.89,1.22,h);
      vec3 shell=mix(denim,jersey,mix(.12,.76,upper)*(1.-plate));
      float boot=1.-smoothstep(.178,.246,h);
      float pad=1.-smoothstep(.057,.15,abs(h-.522));
      shell=mix(shell,denim,.77*max(boot,pad));
      if(h>1.56) shell=mix(denim,jersey,.30);
      if(feminine>.5 && forward<-.11 && h>1.46) shell=vec3(.013,.010,.009);
      dyed=swatch(src,shell,mix(7.7,5.4,feminine));
    }
  `,
  Samurai: `
    // Dyes change the lacquer and silk. Warm brass, the face beneath
    // the visor, hair and beard must stay intact, even on a white suit.
    bool chin=h>1.408 && h<1.48 && ax<.049 && forward>.02 && flesh>.47;
    bool face=chin || (h>=1.48 && h<mix(1.674,1.766,feminine) && ax<.093 && forward>.01);
    // The visor projects beyond the forehead in the fitted mesh.
    if(feminine<.5 && h>1.635 && (forward>.129 || src.r>5.*src.g)) face=false;
    skin*=face?1.:0.;
    if(feminine>.5) {
      if(h<1.494) {
        float red=step(.24,h)*step(h,1.40)*smoothstep(.022,.091,value);
        vec3 armor=mix(denim,jersey,red*.81);
        float binding=smoothstep(.11,.28,src.r-src.b);
        armor=mix(armor,edge,binding);
        dyed=swatch(src,armor,4.2);
      }
    } else if(!face) {
      float ratio=src.g/(src.r+.001);
      float gold=smoothstep(.12,.28,ratio)*(1.-smoothstep(.74,1.,ratio))*
        (1.-smoothstep(.32,.76,src.b/(src.g+.001)))*smoothstep(.042,.13,src.r);
      float lacquer=(1.-smoothstep(.14,.42,ratio))*smoothstep(.017,.079,src.r);
      vec3 panel=swatch(src,jersey,6.6);
      vec3 cloth=mix(src,swatch(src,denim,15.),dipped>.5?.82:.33);
      dyed=mix(mix(cloth,panel,lacquer),src,gold);
      // Five leaves in a roundel match the other armor’s embossed crest.
      vec2 seal=vec2(p.x,(h-1.307)*.96)*18.;
      if(dot(seal,seal)<1.35 && abs(forward)>.071) {
        float r=length(seal);
        float rim=stripe(r-.91,.066);
        float leaves=0.;
        for(int i=0;i<5;++i) {
          leaves=max(leaves,1.-smoothstep(.88,1.04,abs(seal.x)*5.65+abs(seal.y-.51)*3.6));
          seal=mat2(.309,.951,-.951,.309)*seal;
        }
        vec3 medallion=mix(denim,vec3(.78,.437,.091),max(max(leaves,rim),stripe(r,.129)));
        dyed=mix(dyed,medallion*(.75+value),1.-smoothstep(.96,1.,r));
      }
    }
  `,
  Ninja: `
    // Bind the two woven layers across the hip and match the collar,
    // waist sash, scabbard and wraps by their thread pigment.
    float red=smoothstep(1.65,3.,src.r/(src.g+.001))*
      smoothstep(1.30,2.05,src.r/(src.b+.001))*smoothstep(.011,.035,src.r);
    bool face=feminine>.5 ? (h>1.502 || (h>1.421 && src.r>.27 && src.g>.115)) &&
        ax<.112 && forward>-.068 : h>1.608 && h<1.682 && ax<.069 && forward>.072 &&
        src.r>src.b;
    bool hair=feminine>.5 && ((h>1.52 && ax<.112) ||
      (h>1.105 && forward<-.116 && src.r>src.b && red<.5));
    skin*=face?1.:0.;
    if(hair && h>1.709 && forward<.053)
      dyed=mix(src,swatch(src,edge,7.),red);
    if(!face && !hair) {
      float upper=smoothstep(1.014,1.115,h);
      float cowl=smoothstep(1.328,1.592,h);
      float bracer=smoothstep(.258,.365,ax);
      vec3 cloth=mix(denim,jersey,upper*(1.-.78*max(cowl,bracer)));
      vec3 silk=swatch(src,cloth,mix(23.,15.,feminine));
      vec3 ties=swatch(src,edge,mix(6.,7.,feminine));
      dyed=mix(silk,ties,red);
      if(dipped<.5) dyed=mix(dyed,src,.18);
      // Fine ribbing on the tied silk, quieter texture on the hood.
      dyed*=1.+twill(startPoint)*(.66+red*.56);
      // The weathered leather sword sling and grip remain dark.
      float leather=smoothstep(.88,1.53,src.r/(src.b+.001))*(1.-red);
      if(feminine<.5) dyed=mix(dyed,src,leather);
      // A small crescent over two folded peaks, worked in gold thread
      // into the free lapel. Pattern space stays attached through a turn.
      vec2 lapel=mix(vec2(-.092,1.319),vec2(-.096,1.344),feminine);
      vec2 q=(p.xz-lapel)*mix(26.,28.,feminine);
      if(forward>.014 && dot(q,q)<2.) {
        vec3 thread=vec3(.77,.455,.133);
        float r=length(q);
        float moon=(1.-smoothstep(.042,.125,abs(r-.772)))*smoothstep(-.35,-.23,q.y);
        float peak=1.-smoothstep(.054,.143,abs(q.y+.68*abs(q.x)-.285));
        float fold=1.-smoothstep(.047,.135,abs(q.y+.88*abs(q.x)+.057));
        float embroidery=max(moon,max(peak,fold))*(1.-smoothstep(.788,.87,r));
        vec3 badge=mix(denim*.65,thread,embroidery)*clamp(value*6.+.68,.55,1.);
        dyed=mix(dyed,badge,1.-smoothstep(.91,1.02,r));
      }
    }
  `,
  Toymaker: `
    // Separate the warm leather apron and tools from the linen and trousers.
    // The two base meshes use different fabrics, including work pads on hers.
    float ratio=src.g/(src.r+.002);
    skin=0.;
    if(h>1.488 || (ax<.085 && h>1.36 && ratio<.53 && forward>.034)) {
      skin=1.;
      if (feminine<.5) {
        // White moustache, eyebrows and collar pick up warm bounce light.
        skin*=1.-smoothstep(.50,.71,ratio);
        float beard=1.-smoothstep(1.625,1.664,startPoint.y);
        skin*=1.-beard*smoothstep(.37,.58,ratio);
      } else {
        // Retain a trace of workshop dust, softening a dark painted spot.
        vec2 cheek=(startPoint.xy-vec2(-.048,1.626))/vec2(.026,.031);
        float dust=(1.-smoothstep(.46,1.27,length(cheek)))*step(startPoint.z,-.12);
        dyed=mix(src, natural*.78, dust*.88);
        exposed=dust*.96;
        if(h>1.488) dyed=mix(dyed,vec3(value),.13*flesh);
      }
    } else if(feminine<.5) {
      if(ax>.274 && h>.973 && h<1.226 && ratio<.56) skin=1.;
      else if(h<.85 && ratio>.46) dyed=mix(src,swatch(src,denim,20.),smoothstep(.46,.63,ratio));
      else if(h>.731 && h<1.488 && ax<.341 && ratio<.52) {
        float hide=(1.-smoothstep(.36,.52,ratio))*(1.-smoothstep(1.334,1.483,h));
        dyed=mix(src,swatch(src,jersey,8.),hide*mix(.54,.89,dipped));
        // A stamped five-point workshop star on the apron.
        vec2 q=p.xz-vec2(.011,1.20);
        if(forward>.063 && length(q)<.084) {
          float angle=mod(atan(q.x,q.y+.0001)+.791,1.25664)-.6283;
          float distanceToEdge=length(q)*cos(abs(angle)-1.087)-.020;
          dyed=mix(dyed,edge*(.62+value),1.-smoothstep(-.002,.001,distanceToEdge));
        }
      }
    } else if(ax>.204 && h>.876) dyed=swatch(src,vec3(.58,.47,.32),2.2);
    else if(h>.101 && h<1.10) {
      float canvas=smoothstep(.026,.084,src.r);
      dyed=mix(src,swatch(src,denim,4.7),canvas);
    }
  `,
  Elf: `
    // Keep the ranger's boot leather, silver rivets and braided hair intact.
    // A continuous wash preserves the embossed panels under the mantle.
    float ratio=src.g/(src.r+.001);
    if(feminine<.5) {
      if(h>1.365 && ax<.105) skin=1.;
      else if(h<1.488) {
        float panel=smoothstep(.026,.09,value)*(1.-smoothstep(.47,.76,ratio));
        vec3 tinted=swatch(src,jersey,8.);
        vec3 leather=src*vec3(.71,.66,.64);
        dyed=mix(leather,tinted,panel*mix(.74,.86,dipped));
        if(h<.36) dyed=src*.77;
      }
    } else {
      if(h<1.509) {
        float moss=smoothstep(.41,.63,ratio)*(1.-smoothstep(.36,.61,src.b/(src.g+.001)));
        skin=smoothstep(1.284,1.343,h)*(1.-smoothstep(.043,.077,ax))*(1.-moss);
        vec3 cloth=swatch(src,mix(jersey,denim,1.-smoothstep(.82,.92,h)),6.);
        dyed=mix(src,cloth,moss*.94);
        dyed*=1.-.22*smoothstep(.32,.59,value)*smoothstep(.0,.036,1.509-h)*(1.-skin);
      }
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
    } else if(dipped<.5 && h>.965 && h<1.49 && ratio<.26 && blue>.41) {
      // Sun-faded brick checks beside the indigo bib and straw.
      dyed=src*vec3(.72,.81,.83);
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
    if(!beard && !neck && h>.143 && h<1.507) {
      bool scarf=feminine<.5 && h>1.02 && src.r>2.1*src.g && src.r>.023;
      if(scarf) {
        // Silk jacquard on the tie and pocket square.
        vec2 knot=vec2(p.x+.7*h,p.x-.7*h)*81.;
        float spot=length(fract(knot)-.5);
        dyed*=.94+.26*(1.-smoothstep(.065,.19+fwidth(spot),spot));
      } else if(value<.38) {
        float dart=p.x+p.y*.41+.006*sin(h*18.);
        float chalk=abs(fract(dart*63.)-.5);
        float fine=(1.-smoothstep(.016,.063+fwidth(chalk),chalk))*(1.-smoothstep(.14,.5,fwidth(dart)*63.));
        dyed*=1.+twill(startPoint)+fine*.32;
      } else dyed*=.87;
    }
    if(!beard && !neck && dipped>.5 && h<1.543) {
      bool leather=h<.143 && (h<.05 || src.r>1.24*src.b);
      bool silk=feminine<.5 && h>.93 && h<1.488 && src.r>2.1*src.g && src.r>.023;
      if(silk) dyed=mix(dyed,swatch(dyed,edge,5.),.88);
      else if(!leather && value<.38) {
        vec3 wool=mix(jersey,denim,.32);
        dyed=mix(dyed,swatch(dyed,wool,mix(27.,18.,feminine)),.93);
      }
    }
  `,
  ChristmasElf: `
    // A Fair Isle pine band echoes the cuffs. Dye the green and berry
    // yarns independently while keeping the collars, boot leather and belt.
    float ratio=src.g/(src.r+.001);
    bool girl=feminine>.5;
    float pine=smoothstep(girl ? .93 : .58,girl ? 1.26 : .77,ratio);
    float berry=1.-smoothstep(.096,.213,ratio);
    bool face=h>1.45 && h<1.755;
    // Keep the underfold of the cap and the standing collar in the dye bath.
    bool textile=!face || h<1.548 || h>1.692 || (ratio>1.2 && h>1.59);
    skin=face ? 1. : 0.;
    if(h<1.548) skin*=1.-smoothstep(.56,.79,ratio);
    if(face && h>1.532 && h<1.676 && ax<.061 && forward>.063 && ratio<.2) {
      textile=false;
      exposed=smoothstep(.16,.36,src.r);
    }
    float aa=clamp(fwidth(h),.001,.006);
    if(h>.197 && textile) {
      if(!girl) pine*=1.-smoothstep(.35,.56,src.b/(src.g+.001));
      float red=berry*step(.034,src.r);
      vec3 redYarn=dipped>.5 ? (girl ? jersey : denim) : vec3(.447,.019,.027);
      vec3 greenYarn=girl ? denim : jersey;
      dyed=mix(src,swatch(src,greenYarn,girl ? 27. : 10.),pine);
      dyed=mix(dyed,swatch(src,redYarn,girl ? 15. : 9.),red);
      dyed*=1.+twill(startPoint)*max(red,pine);
      float y=h-mix(1.232,1.275,feminine);
      if(abs(y)<.057 && ax<mix(.146,.186,feminine)) {
        float t=atan(p.x,forward+.0001)*2.54648;
        float a=abs(fract(t+.5)-.5)*.085;
        float top=max(abs(y-.024+a*1.24)-.003,a-.016);
        float base=max(abs(y-.004+a*1.24)-.003,a-.023);
        float trunk=max(a-.003,abs(y+.006)-.024);
        float border=abs(abs(y)-.044)-.002;
        float pineStitch=min(min(top,base),min(trunk,border));
        float thread=1.-smoothstep(-aa*.5,aa,pineStitch);
        dyed=mix(dyed,edge*.78,(girl ? red : pine)*thread);
      }
    }
  `,
  Claus: `
    // Dye the cap with the coat, including velvet at the back of the collar.
    // Leave the belt, facial features and cream pile out of the wash.
    float ratio=src.g/(src.r+.001);
    float red=1.-smoothstep(.064,.174,ratio);
    skin*=1.-smoothstep(.58,.734,ratio);
    if(h<1.54 || (feminine<.5 && (h>1.69 || forward<-.061 || ax>.151))) {
      bool trousers=h<mix(.79,1.012,feminine) && ax<.333;
      vec3 coat=trousers ? denim : jersey;
      float nap=trousers ? mix(17.,20.,feminine) : mix(17.,34.,feminine);
      dyed=mix(src,swatch(src,coat,nap),red*mix(.61,1.,dipped));
    }
    if(h<1.433) dyed*=1.+twill(startPoint)*red;
    // Quiet the brightest highlights so individual locks and stitches read.
    if(ratio>.61 && value>.25) dyed*=mix(.87,.57,smoothstep(.25,.87,value));
    // A border of eight-pointed stars follows the turn of the coat.
    float y=h-mix(.945,1.139,feminine);
    float aa=clamp(fwidth(h),.001,.006);
    if(abs(y)<.057 && ax<mix(.347,.212,feminine)) {
      float turn=atan(p.x,forward+.0001)*mix(3.82,3.18,feminine);
      vec2 q=vec2((fract(turn+.5)-.5)*.067,y);
      float crossStitch=max(min(abs(q.x),abs(q.y))-.0025,length(q)-.022);
      float diagonal=max(abs(abs(q.x)-abs(q.y))-.003,length(q)-.017);
      float seam=abs(abs(y)-.034)-.0025;
      float stitchDistance=min(seam,min(crossStitch,diagonal));
      float thread=1.-smoothstep(-aa*.5,aa,stitchDistance);
      dyed=mix(dyed,edge*.77,red*thread);
    }
  `,
  DrDisrespect: `
    if(h<1.515) {
      skin=0.;
      if(h<.958 && h>.219) {
        float cm=sin(54.*p.x+7.*sin(11.*p.y))+sin(59.*p.z+2.*sin(39.*h))
          +.67*cos(95.*h+13.*p.x)+.31*sin(210.*p.x+105.*h);
        // Tonal ripstop, with a pair of darker reinforced knee pads.
        vec3 camo=mix(denim,vec3(.065,.072,.082),.24+.30*smoothstep(-.81,.95,cm));
        if(h>.407 && h<.594 && forward>0.) camo=denim*.48;
        dyed=swatch(src,camo,24.);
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
        // Two narrow racing tapes over a darker, curved side panel.
        float sleeve=smoothstep(.203,.245,ax);
        float seam=h-1.344-.37*ax;
        float panel=max(1.-smoothstep(.0,.006,seam),smoothstep(.135,.192,ax))*(1.-sleeve);
        float cuff=1.-smoothstep(1.00,1.065,h);
        vec3 textile=mix(jersey,denim,.47*max(panel,cuff));
        dyed=swatch(src,textile,ax>.274?1.66:2.46);
        float twin=max(stripe(forward-.024,.009),stripe(forward+.006,.004));
        float tape=max(twin*sleeve,stripe(seam,.006)*(1.-sleeve));
        dyed=mix(dyed,swatch(src,edge,1.48)*.72,tape);
        // Woven three-bar chest patch.
        vec2 crest=vec2(p.x-.094-(h-1.288)*.45,h-1.288);
        float bars=max(stripe(abs(crest.x)-.016,.004),stripe(crest.x,.004));
        if(forward>.045 && abs(crest.y)<.015) dyed=mix(dyed,edge*.8,bars);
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
    bool belt=h>.848 && h<1.258 && ax<.19;
    suit=bra||bottom||belt;
  } else {
    if (pool) {
      h=startPoint.y; ax=abs(startPoint.x);
      // A continuous knee-length jammer, tailored to the bind pose.
      suit=h>.555 && h<1.022;
      line=max(stripe(h-.580,.004),stripe(h-1.003,.003));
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
    // The two cuts share a tapered side panel and twin lines of piping.
    vec3 panel;
    if(pool) {
      float flank=feminine>.5 ?
        ax-.154+.055*smoothstep(.78,1.029,h)-.084*smoothstep(1.038,1.236,h) :
        ax-.148+.042*smoothstep(.628,.97,h);
      float width=max(.001,fwidth(flank));
      panel=mix(denim,jersey,smoothstep(-width,width,flank));
      line=max(line,stripe(flank-.008,.003));
      line=max(line,stripe(flank+.008,.0015)*.73);
      if(feminine<.5) value=.115+.032*sin(93.*h+ax*28.);
    } else {
      // Leave the diamond work on the woven sash. The linen under it
      // has a single contrasting hem and low-contrast dyed side panels.
      float side=smoothstep(.096,.149,ax);
      float hem=mix(.58,.712,feminine);
      panel=mix(denim,jersey,.32+.56*side);
      if(h>1.04) panel=mix(jersey,denim,.1+.53*side);
      line=max(line,stripe(h-hem,.004));
      panel*=.97+.03*cos(331.*p.x)*sin(265.*h);
    }
    // Slight gathering against the waistband and a bound outer seam.
    float ripples=sin(98.*h-36.*ax+1.7*sin(ax*32.));
    float gather=1.-smoothstep(.01,.104,abs(h-mix(.97,.94,feminine)));
    float seam=pool ? stripe(h-mix(.596,.735,feminine),.0014) : 0.;
    float clothLight=clamp(value*1.36+.74,.48,1.03);
    dyed=mix(panel,edge,max(line,seam*.43))*clothLight*(1.+.069*gather*ripples+twill(startPoint)*.75);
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
  const fit = eyeFit(body.id)
  const tint = tones[kit.skin]
  const cut = cuts[kit.role] ?? casual
  m.name = kit.role + ' | ' + kit.sex
  m.userData.cloth = kit.suit
  m.customProgramCacheKey = () => 'crew-4-' + (cut === casual ? 'classic' : kit.role)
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
    if (fit) {
      shader.uniforms.eyePair = { value: new T.Vector4(...fit.slice(0, 4)) }
      shader.uniforms.aperture = { value: new T.Vector2(fit[4], fit[5]) }
      shader.uniforms.iris = { value: new T.Color(fit[6]) }
    }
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
      (fit ? portraitDetail : '') +
      (tribe ? paint : '') +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      {
        vec3 src=diffuseColor.rgb, p=goodSide;
        // Recover contrast along the painted brows, lapel edges and folds
        // without sharpening across different UV islands at a distance.
        #ifdef USE_MAP
          float nearView=1.-smoothstep(.0015,.0045,length(fwidth(startPoint)));
          if(nearView>0.) {
            vec3 broad=textureLod(map,vMapUv,2.2).rgb*diffuse;
            src+=clamp(src-broad,-src*.43,src*.43)*(.39*nearView);
          }
        #endif
        vec3 dyed=src;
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
          ${
            fit
              ? `
          // Pale painted highlights and saturated lips need the same
          // complexion as the cheeks. Preserve teeth, lashes and hair.
          vec2 center=vec2((eyePair.x+eyePair.y)*.5,eyePair.z);
          vec2 faceUV=startPoint.xy*1000.-center;
          float front=1.-smoothstep(24.,62.,abs(startPoint.z*1000.-eyePair.w));
          float faceArea=1.-smoothstep(.78,1.08,length((faceUV+vec2(0.,6.))/vec2(74.,74.)));
          float blush=smoothstep(.052,.18,src.r)*smoothstep(.08,.21,warmth)*(1.-smoothstep(.80,.94,warmth));
          float lips=(1.-smoothstep(.78,1.06,length((faceUV+vec2(0.,67.))/vec2(34.,22.))))*
            (1.-smoothstep(.31,.6,warmth))*smoothstep(.065,.18,src.r);
          coverage=max(coverage,front*skin*max(faceArea*blush,lips));
          `
              : ''
          }
          dyed=mix(dyed,max(adjusted,vec3(.001)),coverage);
        }
        ${fit ? 'dyed=portrait(startPoint,dyed);' : ''}
        diffuseColor.rgb=${tribe ? 'paintFace(startPoint,dyed,feminine)' : 'dyed'};
      }
    `,
      )
  }
  rimLight(m)
  body.variants.set(key, m)
  return m
}
