// Shared foundations: globals, helpers, material patches, model decoding.
import * as THREE from 'three';
export { THREE };

export const G = {            // global game state shared by every module
  scene: null, camera: null, renderer: null, time: 0, dt: 0,
  q: 1,                        // quality 0 low, 1 medium, 2 high
  wet: { value: 0 }, storm: { value: 0 }, uTime: { value: 0 }, wind: { value: 1 },
  sunDir: new THREE.Vector3(0.55, 0.80, -0.50).normalize(),
  zones: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, .001, 1)) }, // dry districts: x, z, radius, life 0..1
  haze: { value: new THREE.Color(0.60, 0.80, 0.97) },
};

export const DRY = `uniform vec4 uZ[4]; float reviveAt(vec2 p,int i,float l){float f=uZ[i].w*(uZ[i].z+7.)-3.;return smoothstep(l-3.,l+.01,f);}
float dryAt(vec2 p){float d=0.;for(int i=0;i<4;i++){float l=distance(p,uZ[i].xy);float q=smoothstep(uZ[i].z,uZ[i].z*.80,l);d=max(d,q*(1.-reviveAt(p,i,l)));}return d;}`;
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const angDiff = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(seed) { let s = seed >>> 0; return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const h2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise2(x, y) { const X = Math.floor(x), Y = Math.floor(y); let a = x - X, b = y - Y; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); return lerp(lerp(h2(X, Y), h2(X + 1, Y), a), lerp(h2(X, Y + 1), h2(X + 1, Y + 1), a), b); }
export function fbm2(x, y, o = 5) { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise2(x, y); n += a; a *= .5; x = x * 2.03 + 11.3; y = y * 2.03 + 4.7; } return s / n; }

// ---------- global shader look: aerial haze instead of flat fog, and rain wetness ----------
THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying float vFogDepth; varying vec3 vFogW;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
vFogDepth = -mvPosition.z; vFogW = (vec4(mvPosition.xyz,0.) * viewMatrix).xyz;
#endif`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; varying float vFogDepth; varying vec3 vFogW; uniform float fogDensity;
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
{ vec3 fd = normalize(vFogW); float ff = 1. - exp(-fogDensity*max(0.,vFogDepth-25.));
  float sunA = pow(max(dot(fd, vec3(0.5036,0.7325,-0.4578)),0.),4.);
  vec3 fc = mix(fogColor, fogColor*vec3(1.18,1.1,.96)+.04, sunA);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fc, ff*.92); }
#endif`;

// Adds rain wetness + soft rim light to a standard material.
export function dress(m, { rim = 0, wet = 1, ground = 0, wrap = 0, bump = 0, bs = 1, extra } = {}) {
  const old = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    old && old.call(m, s, r);
    s.uniforms.uWet = G.wet; s.uniforms.uTime = G.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wq=instanceMatrix*wq;
        #endif
        vWp=(modelMatrix*wq).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWp; uniform float uWet,uTime;
      float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { float w=uWet*${wet.toFixed(2)}; ${ground ? `float pud=smoothstep(.42,.62,vn2(vWp.xz*.45)*.65+vn2(vWp.xz*1.7)*.35); w*=mix(.65,1.,pud);` : ''}
          diffuseColor.rgb*=mix(1.,${ground ? '.62' : '.80'},w); roughnessFactor=mix(roughnessFactor,${ground ? 'mix(.34,.05,pud)' : '.30'},w); }`)
      .replace('#include <opaque_fragment>', `
        ${rim ? `{ float rr=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.2); outgoingLight+=rr*${rim.toFixed(2)}*vec3(.75,.92,1.)*(.35+.65*saturate(normal.y*.5+.6)); }` : ''}
        { vec3 o=outgoingLight; outgoingLight=vec3(o.r>=0.?min(o.r,5.):diffuseColor.r*.3,o.g>=0.?min(o.g,5.):diffuseColor.g*.3,o.b>=0.?min(o.b,5.):diffuseColor.b*.3); }
        #include <opaque_fragment>`);
    // fine surface relief from layered noise, so walls and rock catch the light up close
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float bd=length(vViewPosition); float bk=${bump.toFixed(3)}*(1.-smoothstep(12.,60.,bd)); if(bk>.0005){ vec3 q=vWp*${bs.toFixed(2)}; vec3 an=abs(normalize(cross(dFdx(vWp),dFdy(vWp)))); vec2 bp=an.y>.6?q.xz:(an.x>an.z?q.zy:q.xy); float e=.35; 
        #define BH(p) (vn2((p)*2.)*.5+vn2((p)*5.3)*.3+vn2((p)*13.)*.2)
        float h0=BH(bp),hx=BH(bp+vec2(e,0.)*.2)-h0,hy=BH(bp+vec2(0.,e)*.2)-h0; vec3 T=normalize(dFdx(-vViewPosition)),Bt=normalize(cross(normal,T)); normal=normalize(normal-(T*hx+Bt*hy)*bk*10.); } }`);
    if (extra) extra(s);
  };
  m.customProgramCacheKey = () => 'dress' + bump + '/' + bs + rim + wet + ground + wrap + (m.userData.key || '');
  return m;
}

// ---------- packed character meshes ----------
const u8 = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
export function decode(g, skinned) {
  const geo = new THREE.BufferGeometry(), n = g.n, p16 = new Uint16Array(u8(g.p).buffer), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = p16[i * 4 + k] * g.sc + g.lo[k];
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const nm = new Int8Array(u8(g.nm).buffer), nf = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nf[i * 3 + k] = nm[i * 4 + k] / 127;
  geo.setAttribute('normal', new THREE.BufferAttribute(nf, 3));
  const c = u8(g.c), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const ao = c[i * 4 + 3] / 255; for (let k = 0; k < 3; k++) { const v = c[i * 4 + k] / 255; col[i * 3 + k] = v * v * lerp([.62, .5, .5][k] * ao, 1, ao); } }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (skinned) { geo.setAttribute('skinIndex', new THREE.BufferAttribute(u8(g.si), 4)); geo.setAttribute('skinWeight', new THREE.BufferAttribute(u8(g.sw), 4, true)); }
  const ib = u8(g.i).buffer; geo.setIndex(new THREE.BufferAttribute(g.w === 2 ? new Uint16Array(ib) : new Uint32Array(ib), 1));
  geo.computeBoundingSphere(); return geo;
}
const MATS = {};
export function charMat(kind) {
  if (MATS[kind]) return MATS[kind];
  const P = { skin: [.52, 0, .28], hair: [.62, 0, .34], cloth: [.86, 0, .30], gloss: [.34, .0, .22], leather: [.58, 0, .2], metal: [.28, .85, .2], ray: [.42, 0, .38], glow: [.3, 0, 0], std: [.7, 0, .2] }[kind];
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: P[0], metalness: P[1], envMapIntensity: .9 });
  if (kind === 'glow') { m.emissive.set('#25e8d4'); m.emissiveIntensity = 2.2; }
  m.userData.key = kind;
  // fine fabric / pore grain and warm subsurface falloff
  dress(m, { rim: P[2], wet: kind === 'glow' ? 0 : .7, extra: kind === 'glow' ? null : s => { const H = {"cloth": "(sin((q.x+q.y+q.z*.6)*1900.)*.00016*f1+(n3(q*vec3(16.,9.,16.))+.5*n3(q*vec3(37.,20.,37.)))*.0065)", "leather": "(n3(q*420.)*.0004*f1+n3(q*60.)*.0012)", "skin": "(n3(q*700.)*.00014*f1)", "hair": "((n3(q*vec3(190.))+.6*n3(q*vec3(420.)))*.0045)"}[kind]; if (H) { s.vertexShader = 'varying vec3 vRq;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRq=position;'); s.fragmentShader = `varying vec3 vRq; float n3h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));} float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(n3h(i),n3h(i+vec3(1,0,0)),f.x),mix(n3h(i+vec3(0,1,0)),n3h(i+vec3(1,1,0)),f.x),f.y),mix(mix(n3h(i+vec3(0,0,1)),n3h(i+vec3(1,0,1)),f.x),mix(n3h(i+vec3(0,1,1)),n3h(i+vec3(1,1,1)),f.x),f.y),f.z);}\n` + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{ vec3 q=vRq; float fw=length(fwidth(q)); float f1=1.-smoothstep(.0006,.0016,fw); float hh=${H}; vec3 sx=dFdx(vViewPosition),sy=dFdy(vViewPosition); vec3 r1=cross(sy,normal),r2_=cross(normal,sx); float det=dot(sx,r1); vec3 gr=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2_); float k=1.-smoothstep(.004,.014,fw); if(k>.01) normal=normalize(mix(normal,normalize(abs(det)*normal+gr),k)); }`); } s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight += diffuseColor.rgb * .17 * (1. - uWet * .5);\n#include <opaque_fragment>'); } });
  return MATS[kind] = m;
}
