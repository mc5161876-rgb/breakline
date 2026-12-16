import { BufferAttribute } from './three.js'

// Parameterize the original curved ribbon in its authored rest space. The two
// faces share the same surface coordinates, so the design wraps around the
// contour, remains attached through the entire motion and meets at the tip.
function arc(t, a, b, c, d) {
  const s = 1 - t
  return a * s * s * s + 3 * b * s * s * t + 3 * c * s * t * t + d * t * t * t
}
const rows = Array.from({ length: 37 }, (_, i) => {
  const t = i / 36
  const z = arc(t, 1.17, 2.23, 2.92, 2.915),
    y = arc(t, -0.231, -0.57, 0.186, 1.45)
  return {
    t,
    z,
    y,
    dz: arc(t, 1.17, 2.023, 2.49, 2.915) - z,
    dy: arc(t, 0.188, 0.15, 0.31, 1.45) - y,
  }
})
function unwrap(geometry) {
  const a = geometry.attributes.position,
    uv = new Float32Array(a.count * 2)
  for (let i = 0; i < a.count; i++) {
    const z = a.getZ(i),
      y = a.getY(i)
    uv[2 * i] = -1
    if (z < 1.15 || Math.abs(a.getX(i)) > 0.074) continue
    let best = 1e-5
    for (const row of rows) {
      const u = z - row.z,
        v = y - row.y
      const d = row.dz * row.dz + row.dy * row.dy
      const w = d === 0 ? 0.5 : (u * row.dz + v * row.dy) / d
      if (w < -0.005 || w > 1.005) continue
      const error = (u - w * row.dz) ** 2 + (v - w * row.dy) ** 2
      if (error < best) {
        best = error
        uv[2 * i] = row.t
        uv[2 * i + 1] = w
      }
    }
  }
  geometry.setAttribute('tideCoord', new BufferAttribute(uv, 2))
}

// Cloning just the two metal materials keeps the other atlas users unchanged.
// Both the world actor and the foreground use this same prepared geometry.
export function prepareLagoon(curved) {
  curved.traverse((mesh) => {
    if (!mesh.isMesh || !/Satin|satin/.test(mesh.material.name)) return
    mesh.material = mesh.material.clone()
    mesh.material.userData.lagoon = true
    unwrap(mesh.geometry)
  })
}

export const lagoon = `
  if (tideUv.x>=-.001) {
    float t=tideUv.x, w=tideUv.y;
    float aa=max(.0015,fwidth(w)*.55);
    float front=abs(dot(normalize(vViewPosition),normal));
    vec3 R=reflect(-normalize(vViewPosition),normal);
    float shift=R.x*.31+R.y*.36+front*.3;
    // Three interference colors, lightly disturbed by the brushed substrate.
    float u=t*1.14 + .15*w + .03*sin(w*6.+t*8.) + patina*.045;
    float flow=sin(u*9.2+1.9*shift)*.5+.5;
    vec3 deep=vec3(.013,.025,.114);
    vec3 sea=vec3(.012,.62,.73);
    vec3 night=vec3(.39,.037,.68);
    vec3 dye=mix(mix(night,vec3(.018,.15,.68),flow),sea,smoothstep(.24,.95,flow));
    float current=w-.14*sin(t*9.+.5)-.085*sin(t*21.+3.2*w)+patina*.038;
    float wave=sin(24.*current-6.*t+.53*sin(t*45.));
    float filament=pow(max(0.,wave),7.)*(1.-smoothstep(.012,.075,aa));
    float inner=1.-smoothstep(.56,.76,w);
    vec3 film=mix(deep,dye,(.39+.18*wave+.26*inner+.1*brush));
    film+=vec3(.12,.31,.41)*filament*(.42+.4*flow);
    // A fine gilt line and a four-point star inlaid in a dark diamond.
    float rule=abs(w-.109);
    float gold=1.-smoothstep(.012,.012+aa,rule);
    vec2 crest=(vec2(t,w)-vec2(.18,.41))*vec2(6.2,1.);
    vec2 ab=abs(crest);
    float diamond=ab.x+ab.y;
    float outline=1.-smoothstep(.012,.013+aa,abs(diamond-.192));
    float star=1.-smoothstep(.047,.049+aa,diamond*.24+sqrt(ab.x*ab.y));
    film=mix(film,deep,1.-smoothstep(.19,.19+aa,diamond));
    gold=max(gold,max(outline,star));
    gold*=1.-smoothstep(.057,.14,aa);
    film=mix(film,vec3(1.,.62,.21),gold);
    float silver=max(1.-smoothstep(.061-aa,.061+aa,w),smoothstep(.69-aa,.69+aa,w));
    silver=max(silver,1.-smoothstep(.01,.01+aa,abs(w-.635)));
    // The bright band travels in response to the view, never to a clock.
    float glint=1.-smoothstep(.0,.17,abs(dot(R,vec3(.38,.81,.23)) + .74*t-.39));
    vec3 edgeTint=mix(vec3(.32,.5,.61),vec3(.87,.97,1.),.4+.48*glint+.12*sin(14.*t+shift*7.));
    film=mix(film,edgeTint,silver);
    film*=1.+.24*patina+.05*fleck+.058*brush;
    diffuseColor.rgb=film;
    roughnessFactor=clamp(.256+.094*patina+.032*brush-.038*silver+.13*scrape,.16,.43);
    metalnessFactor=.63+.21*silver;
    totalEmissiveRadiance+=film*(.18+.3*glint+.09*silver+.15*gold);
    totalEmissiveRadiance+=vec3(.68,.87,1.)*pow(glint,5.)*(.08+.44*silver);
  } else {
    // Polished brass around the original eyelet and inset hardware.
    float ringRadius=length(localPos.zy);
    if(ringRadius<.283) {
      float inlay=1.-smoothstep(.208,.227,ringRadius);
      diffuseColor.rgb=mix(vec3(.013,.066,.13),vec3(.82,.45,.15),inlay);
      roughnessFactor=.32-.12*inlay;
      totalEmissiveRadiance+=diffuseColor.rgb*.14;
    }
  }
`
