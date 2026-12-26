// Sky, sun, water, reflections and the final film look.
import { THREE, G, V3, lerp, clamp, damp, rng } from './core.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

const SKYFN = `uniform sampler2D tDay,tStorm; uniform float uStorm;
vec3 skyAt(vec3 d){ float e=asin(clamp(d.y,-1.,1.)); vec2 uv=vec2(atan(d.x,-d.z)/6.2831853+.5, pow(clamp((e+.1)/1.6707963,0.,1.),.6666667));
  return mix(textureLod(tDay,uv,0.).rgb, textureLod(tStorm,uv,0.).rgb*1.15, uStorm); }`;
const U = { tDay: { value: null }, tStorm: { value: null }, uStorm: G.storm, uTime: G.uTime, uSun: { value: G.sunDir }, uFlash: { value: 0 } };
export const envU = U; export let sun, hemi, water, sky; let envDay, envStorm, scene, renderer;

const load = u => new Promise((ok, no) => new THREE.TextureLoader().load(u, t => { t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; ok(t); }, undefined, no));
export async function buildEnv(s, r, coast) {
  scene = s; renderer = r; [U.tDay.value, U.tStorm.value] = await Promise.all([load(new URL('../assets/sky_day.jpg', import.meta.url).href), load(new URL('../assets/sky_storm.jpg', import.meta.url).href)]);
  const mk = (extra) => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: U, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 vD;uniform vec3 uSun;uniform float uFlash;${SKYFN}
    void main(){vec3 d=normalize(vD);vec3 c=skyAt(d);float s=max(dot(d,uSun),0.);float day=1.-uStorm; ${extra}
      c+=uFlash*vec3(.5,.55,.7)*(.4+.6*smoothstep(-.1,.6,d.y)); gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }` });
  sky = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), mk('c+=day*(vec3(1.,.93,.75)*pow(s,900.)*7.+vec3(1.,.9,.7)*pow(s,60.)*.22);')); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
  // image-based light from the painted sky, with warm ground bounce
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(50, 40, 24), mk('c*=1.0; c+=day*vec3(1.,.9,.7)*pow(s,40.)*2.; if(d.y<-.02)c=mix(vec3(.40,.44,.40),vec3(.16,.26,.30),uStorm)*mix(1.,.8,-d.y);')); es.add(dome); const keep = G.storm.value;
  G.storm.value = 0; envDay = pm.fromScene(es, 0, .1, 100).texture; G.storm.value = 1; envStorm = pm.fromScene(es, 0, .1, 100).texture; G.storm.value = keep; scene.environment = envDay; scene.environmentIntensity = .62;
  sun = new THREE.DirectionalLight('#ffeccb', 3.5); sun.castShadow = true; const q = [1024, 1536, 2048][G.q]; sun.shadow.mapSize.set(q, q); const c = sun.shadow.camera; c.left = c.bottom = -30; c.right = c.top = 30; c.near = 1; c.far = 190; sun.shadow.bias = -.0004; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight('#bfe2ff', '#c9b48c', .55); scene.add(hemi); scene.fog = new THREE.FogExp2('#a9d6f3', .00085);
  makeWater(coast);
}
function noiseTex() { const N = 256, h = new Float32Array(N * N), r = rng(12), w = []; for (let i = 0; i < 46; i++) { const kx = Math.round((r() - .5) * 26), ky = Math.round((r() - .5) * 26); const k = Math.hypot(kx, ky) || 1; w.push([kx, ky, r() * 6.28, 1 / Math.pow(k, 1.05)]); } for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (const [a, b, p, m] of w) s += Math.sin((x * a + y * b) / N * 6.2832 + p) * m; h[y * N + x] = s; } const d = new Uint8Array(N * N * 4); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const g = (a, b) => h[((b + N) % N) * N + (a + N) % N]; const dx = (g(x + 1, y) - g(x - 1, y)) * 2.1, dy = (g(x, y + 1) - g(x, y - 1)) * 2.1, o = (y * N + x) * 4; d[o] = clamp(dx * .5 + .5) * 255; d[o + 1] = clamp(dy * .5 + .5) * 255; d[o + 2] = clamp(h[y * N + x] * .16 + .5) * 255; d[o + 3] = 255; } const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
function makeWater(coast) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...U, tN: { value: noiseTex() }, tC: { value: coast }, uShade: { value: null }, uRip: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, -99, 0)) } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec3 vW;uniform sampler2D tN,tC;uniform float uTime,uFlash;uniform vec3 uSun;uniform vec4 uRip[4];${SKYFN}
   float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   void main(){ vec2 p=vW.xz; vec3 V=cameraPosition-vW; float D=length(V); V/=D; float t=uTime; float far=smoothstep(30.,700.,D);
    vec4 a=texture2D(tN,p*.021+vec2(t*.011,t*.007)),b=texture2D(tN,p*.057+vec2(-t*.019,t*.013)),c=texture2D(tN,p*.0063+vec2(t*.003,-t*.004)),e=texture2D(tN,p*.17+vec2(t*.03,-t*.025));
    vec2 n=(c.xy-.5)*.9+(a.xy-.5)*.95+(b.xy-.5)*.62*(1.-far*.7)+(e.xy-.5)*.35*(1.-smoothstep(10.,90.,D)); n*=mix(.30,.52,uStorm)*mix(1.,.42,far);
    for(int i=0;i<4;i++){float q=t-uRip[i].z;if(q<3.){vec2 d=p-uRip[i].xy;float l=length(d);float w=sin(l*5.-q*14.)*exp(-pow(l-q*3.2,2.)*1.2)*(1.-q/3.);n+=d/max(l,.1)*w*.5;}}
    if(uStorm>.05){ vec2 g=p*1.6; vec2 id=floor(g),f=fract(g)-.5; float r=hh(id),ph=fract(t*1.4+r*9.); vec2 o=(vec2(hh(id+3.),hh(id+7.))-.5)*.5; float l=length(f-o); n+=(f-o)/max(l,.02)*sin((l-ph*.45)*55.)*smoothstep(.10,.0,abs(l-ph*.45))*(1.-ph)*.5*uStorm*(1.-smoothstep(8.,45.,D)); }
    vec3 N=normalize(vec3(-n.x,1.,-n.y)); float F=.02+.98*pow(1.-max(dot(N,V),0.),5.); vec3 R=reflect(-V,N); R.y=abs(R.y)*.92+.03; vec3 sk=skyAt(normalize(R));
    vec2 cu=(p-vec2(-140.,-330.))/420.; vec2 cd=vec2(1.); if(all(greaterThan(cu,vec2(0.)))&&all(lessThan(cu,vec2(1.)))) cd=texture2D(tC,cu).xy; float sh=cd.x,nr=cd.y;
    vec3 deep=mix(vec3(.002,.170,.420),vec3(.020,.075,.115),uStorm),mid=mix(vec3(.002,.40,.58),vec3(.03,.14,.17),uStorm),shal=mix(vec3(.06,.72,.70),vec3(.08,.24,.25),uStorm);
    float dv=sh+(c.z-.5)*.35; vec3 col=mix(shal,mid,smoothstep(.0,.34,dv)); col=mix(col,deep,smoothstep(.45,1.15,dv+far*.5)); col*=.86+.45*(a.z-.5)+.5*(c.z-.5);
    float sss=pow(max(dot(V,-normalize(vec3(uSun.x,-.1,uSun.z))),0.),3.)*max(0.,a.z+c.z-1.02); col+=sss*vec3(.05,.42,.38)*(1.-uStorm);
    vec3 o=mix(col,sk,min(F*.62,mix(.30,.62,uStorm))); float hv=max(dot(N,normalize(V+uSun)),0.); vec3 N2=normalize(vec3(-n.x*2.2,1.,-n.y*2.2)); float gl=pow(max(dot(N2,normalize(V+uSun)),0.),520.)*1.9+pow(hv,160.)*.45; o+=gl*vec3(1.,.93,.78)*(1.-uStorm);
    float sp=step(.985,e.z*.62+b.z*.55)*(1.-smoothstep(40.,260.,D)); o+=sp*.35*(1.-uStorm);
    float fo=nr*1.0+(a.z-.5)*.9+sin(nr*9.-t*1.3)*.16; float foam=smoothstep(.42,.10,fo)+smoothstep(.10,.0,abs(fo-.62))*.35; foam*=smoothstep(.36,.62,e.z*.6+b.z*.5); o=mix(o,mix(vec3(.94,.98,1.),vec3(.5,.6,.64),uStorm),clamp(foam,0.,.9)*(1.-smoothstep(120.,320.,D)));
    float cap=smoothstep(.70,.78,a.z*.55+b.z*.5)*mix(.10,.45,uStorm)*(1.-smoothstep(150.,500.,D)); o+=cap*mix(1.,.5,uStorm);
    vec3 hz=mix(vec3(.56,.80,.94),vec3(.30,.40,.46),uStorm); o=mix(o,hz,(1.-exp(-D*.00042))*.7); o+=uFlash*.12; gl_FragColor=vec4(o,1.);
    #include <colorspace_fragment>
    }` });
  const g = new THREE.PlaneGeometry(5200, 5200, 1, 1); g.rotateX(-Math.PI / 2); water = new THREE.Mesh(g, m); water.position.set(300, 0, -400); scene.add(water); let ri = 0; water.ripple = (x, z) => { m.uniforms.uRip.value[ri++ % 4].set(x, z, G.time, 0); };
}
let flash = 0, nextF = 6; export let onThunder = { fn: null };
export function updateEnv(dt, focus, stormTarget) {
  G.storm.value = damp(G.storm.value, stormTarget, .55, dt); if (Math.abs(G.storm.value - stormTarget) < .003) G.storm.value = stormTarget; const s = G.storm.value; G.wet.value = damp(G.wet.value, stormTarget, .35, dt); G.wind.value = lerp(1, 2.1, s);
  scene.environment = s > .5 ? envStorm : envDay; scene.environmentIntensity = s > .5 ? lerp(.55, 1.25, (s - .5) * 2) : lerp(.60, .42, s * 2); sun.intensity = lerp(3.9, .75, s); sun.color.setRGB(lerp(1, .72, s), lerp(.85, .84, s), lerp(.62, 1, s)); hemi.intensity = lerp(.95, .95, s); hemi.color.setRGB(lerp(.66, .40, s), lerp(.74, .56, s), lerp(.94, .72, s)); hemi.groundColor.setRGB(lerp(.80, .16, s), lerp(.60, .20, s), lerp(.36, .22, s)); scene.fog.color.setRGB(lerp(.40, .20, s), lerp(.68, .29, s), lerp(.90, .36, s)); scene.fog.density = lerp(.00085, .0017, s);
  if (s > .8) { nextF -= dt; if (nextF < 0) { nextF = 9 + Math.random() * 14; flash = 1; onThunder.fn && onThunder.fn(); } } flash = Math.max(0, flash - dt * 2.6); U.uFlash.value = flash > 0 ? flash * (Math.sin(flash * 26) > -.2 ? 1 : .3) : 0;
  // texel-snapped shadow frustum around the player
  const sz = 60 / sun.shadow.mapSize.x, d = G.sunDir, r = V3(d.z, 0, -d.x).normalize(), u = V3().crossVectors(d, r); const a = Math.round(focus.dot(r) / sz) * sz, b = Math.round(focus.dot(u) / sz) * sz, c = focus.dot(d); sun.target.position.set(0, 0, 0).addScaledVector(r, a).addScaledVector(u, b).addScaledVector(d, c); sun.position.copy(sun.target.position).addScaledVector(d, 90);
}

// ---------- post: bloom, light shafts, grade, rain on the lens ----------
const FINAL = { uniforms: { tDiffuse: { value: null }, uTime: G.uTime, uStorm: G.storm, uLens: { value: 0 }, uSunP: { value: new THREE.Vector3(.5, .8, 0) }, uAsp: { value: 1.6 }, uSpeed: { value: 0 }, uFade: { value: 0 }, uPulse: { value: 0 }, uTaps: { value: 12 }, uHurt: { value: 0 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uTime,uStorm,uLens,uAsp,uSpeed,uFade,uPulse,uTaps,uHurt;uniform vec3 uSunP;
  float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} vec3 h3(vec2 p){return vec3(h1(p),h1(p+17.3),h1(p+41.7));}
  vec3 drops(vec2 uv,float sc,float t){ vec2 g=uv*vec2(uAsp,1.)*sc; g.y+=t*.25; vec2 id=floor(g); g.y+=h1(id.xx)*3.; id=floor(g); vec2 f=fract(g)-.5; vec3 r=h3(id); float life=fract(t*.35+r.z); vec2 o=(r.xy-.5)*.5; o.y+=(life-.5)*-.3*r.x; vec2 d=(f-o)*vec2(1.,.8); float s=.10+.12*r.x; float m=smoothstep(s,s*.55,length(d))*smoothstep(0.,.08,life)*smoothstep(1.,.6,life)*step(.45,r.y); return vec3(d/s*m,m); }
  vec3 tone(vec3 c){ // gentle shoulder that keeps colour vivid
    float p=max(c.r,max(c.g,c.b)); float s=.74; if(p>s){float n=s+(1.-s)*(1.-exp(-(p-s)/(1.-s)*.82)); c*=n/p; c=mix(c,vec3(n),clamp((p-1.)*.16,0.,.55));} return c; }
  vec3 safe(vec3 c){return vec3(c.r>=0.?c.r:0.,c.g>=0.?c.g:0.,c.b>=0.?c.b:0.);}
  void main(){ vec2 uv=vUv,off=vec2(0.); float dm=0.; if(uLens>.01){ vec3 a=drops(uv,5.,uTime),b=drops(uv+.37,9.,uTime*1.2); off=(a.xy*a.z*.05+b.xy*b.z*.03)*uLens; dm=(a.z+b.z)*uLens; }
   vec2 c0=uv-.5; if(uPulse>.001){float l=length(c0*vec2(uAsp,1.));float w=sin((l-uPulse*1.6)*40.)*exp(-pow((l-uPulse*1.6)*7.,2.));off+=normalize(c0+1e-4)*w*.012*(1.-uPulse);}
   vec3 c; if(uSpeed>.02){ c=vec3(0.); for(int i=0;i<6;i++){ c+=texture2D(tDiffuse,uv-off-c0*float(i)*.0065*uSpeed*dot(c0,c0)*3.5).rgb; } c/=6.; } else c=texture2D(tDiffuse,uv-off).rgb;
   if(uSunP.z>.01){ vec2 d=(uSunP.xy-uv)/uTaps*.85; vec2 q=uv+d*h1(uv*913.+uTime); float w=1.; vec3 s=vec3(0.); for(int i=0;i<16;i++){ if(float(i)>=uTaps)break; q+=d; vec3 k=texture2D(tDiffuse,clamp(q,0.,1.)).rgb; s+=min(max(k-1.03,0.),vec3(1.4))*w; w*=.92; } c+=s/uTaps*vec3(1.,.90,.68)*uSunP.z*.55; }
   c+=dm*.05*vec3(.8,.9,1.); c=tone(safe(c)*mix(1.06,1.22,uStorm));
   c=mix(vec3(0.),vec3(1.),pow(max(c,0.),vec3(1./2.2))); c=mix(c,c*c*(3.-2.*c),mix(.42,.55,uStorm)); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,mix(1.14,1.12,uStorm)); c+=vec3(.012,.004,-.006)*(1.-uStorm)*(l);
   float v=dot(c0*vec2(.95,1.05),c0*vec2(.95,1.05)); c*=1.-v*mix(.42,.8,uStorm); c=mix(c,vec3(.85,.15,.2),uHurt*smoothstep(.12,.5,v)*.7); c+=(h1(uv*vec2(1613.,997.)+fract(uTime))-.5)*.014; c*=1.-uFade; gl_FragColor=vec4(c,1.); }` };
export class Post { constructor(r, s, c) { const sz = r.getDrawingBufferSize(new THREE.Vector2()); const rt = new THREE.WebGLRenderTarget(sz.x, sz.y, { type: THREE.HalfFloatType, samples: G.q === 0 ? 2 : 4 }); this.r = r; this.c = new EffectComposer(r, rt); this.c.setPixelRatio(1); this.c.setSize(sz.x, sz.y); this.c.addPass(new RenderPass(s, c)); this.bloom = new UnrealBloomPass(new THREE.Vector2(sz.x / 2, sz.y / 2), .30, .55, 1.12); this.c.addPass(this.bloom); this.f = new ShaderPass(FINAL); this.f.renderToScreen = true; this.f.uniforms.uTaps.value = [8, 12, 16][G.q]; this.c.addPass(this.f); this.u = this.f.uniforms; this.cam = c; this.v = V3(); }
  size() { const z = this.r.getDrawingBufferSize(new THREE.Vector2()); this.c.setSize(z.x, z.y); this.bloom.setSize(z.x / 2, z.y / 2); this.u.uAsp.value = z.x / z.y; }
  render(dt) { this.v.copy(this.cam.position).addScaledVector(G.sunDir, 500).project(this.cam); const f = V3(); this.cam.getWorldDirection(f); const k = clamp((f.dot(G.sunDir) - .12) * 2.2) * (1 - G.storm.value); this.u.uSunP.value.set(this.v.x * .5 + .5, this.v.y * .5 + .5, f.dot(G.sunDir) > .05 ? k : 0); this.u.uSunP.value.y = Math.min(1.35, this.u.uSunP.value.y); this.bloom.strength = lerp(.22, .5, G.storm.value); this.c.render(dt); } }
