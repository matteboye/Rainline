// Nell, Pip, the great Rain Ray, zestlings, sweeper bots and townsfolk.
import { THREE, G, V3, clamp, lerp, smooth, damp, rng, dress, decode, charMat } from './core.js';
import MODELS from '../assets/models.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, sin = Math.sin, cos = Math.cos;
const PARENT = { hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
// periodic Catmull-Rom over evenly spaced keys
const key = (k, p) => { const n = k.length, x = (((p % 1) + 1) % 1) * n, i = Math.floor(x), f = x - i, a = k[(i + n - 1) % n], b = k[i % n], c = k[(i + 1) % n], d = k[(i + 2) % n]; return .5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - a - 3 * c + d) * f * f * f); };
const RUN = { th: [-.66, -.34, .06, .46, .44, -.16, -.84, -1.0], kn: [.28, .58, .46, .28, 1.05, 1.95, 1.7, .62], ft: [-.22, .06, .02, .5, .7, .35, .05, -.18] };
const WALK = { th: [-.42, -.22, .0, .24, .34, .02, -.36, -.48], kn: [.10, .24, .14, .12, .5, .95, .66, .2], ft: [-.2, .02, 0, .2, .45, .15, -.05, -.18] };

export class Nell {
  constructor() {
    const D = MODELS.nell; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.b = {}; const names = Object.keys(D.bones), bones = names.map(n => { const b = new THREE.Bone(); b.name = n; this.b[n] = b; return b; });
    names.forEach(n => { const p = PARENT[n], a = D.bones[n][0], o = p ? D.bones[p][0] : [0, 0, 0]; this.b[n].position.set(a[0] - o[0], a[1] - o[1], a[2] - o[2]); p ? this.b[p].add(this.b[n]) : this.body.add(this.b[n]); this.b[n].userData.rest = this.b[n].position.clone(); });
    this.body.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones); this.meshes = [];
    for (const k in D.groups) { const m = new THREE.SkinnedMesh(decode(D.groups[k], true), charMat(k)); m.bind(sk, new THREE.Matrix4()); m.castShadow = k !== 'glow'; m.receiveShadow = true; m.frustumCulled = false; this.body.add(m); this.meshes.push(m); }
    this.face();
    // rail hook in the right hand
    this.tool = new THREE.Group(); for (const k in MODELS.tool.groups) { const m = new THREE.Mesh(decode(MODELS.tool.groups[k]), charMat(k)); m.castShadow = true; this.tool.add(m); }
    this.tool.position.set(-.030, -.074, .004); this.tool.rotation.set(PI / 2 + .25, 0, 0); this.tool.scale.setScalar(1.15); this.b.handR.add(this.tool);
    this.tip = new THREE.Object3D(); this.tip.position.set(0, .52, .06); this.tool.add(this.tip);
    this.makeGlider(); this.makeRibbons();
    this.phase = 0; this.state = 'idle'; this.t = 0; this.pose = {}; this.from = {}; this.blend = 1; this.lean = 0; this.bank = 0; this.blink = 2; this.attackT = 9; this.look = 0; this.lookY = 0; this.glideK = 0;
    names.forEach(n => { this.pose[n] = [0, 0, 0]; this.from[n] = [0, 0, 0]; }); this.off = [0, 0, 0]; this.offFrom = [0, 0, 0];
  }
  face() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const c = cv.getContext('2d');
    c.fillStyle = '#fffaf2'; c.fillRect(0, 0, 256, 256);
    let g = c.createRadialGradient(128, 136, 10, 128, 128, 74); g.addColorStop(0, '#a8652a'); g.addColorStop(.6, '#6b3514'); g.addColorStop(1, '#2a1208'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 72, 0, 7); c.fill();
    c.fillStyle = '#0d0605'; c.beginPath(); c.arc(128, 128, 36, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(152, 98, 17, 0, 7); c.fill(); c.globalAlpha = .6; c.beginPath(); c.arc(104, 154, 8, 0, 7); c.fill(); c.globalAlpha = 1;
    g = c.createLinearGradient(0, 40, 0, 120); g.addColorStop(0, 'rgba(40,14,8,.75)'); g.addColorStop(1, 'rgba(40,14,8,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 120);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const em = new THREE.MeshStandardMaterial({ map: tex, roughness: .12, envMapIntensity: .8 }), dark = new THREE.MeshStandardMaterial({ color: '#1a0c08', roughness: .7 });
    const head = this.b.head, o = V3(...MODELS.nell.bones.head[0]); this.eyes = [];
    for (const s of [-1, 1]) {
      const e = new THREE.Group(), g1 = new THREE.SphereGeometry(1, 20, 14, PI / 2 - 1.05, 2.1, PI / 2 - .95, 1.9); g1.rotateY(PI);
      const uv = g1.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, lerp(-.05, 1.05, 1 - uv.getX(i)) * 1, lerp(-.05, 1.05, uv.getY(i)));
      g1.rotateY(PI); const eye = new THREE.Mesh(g1, em); eye.scale.set(.0245, .0200, .012); e.add(eye);
      const lash = new THREE.Mesh(new THREE.TorusGeometry(1, .13, 6, 18, PI * .92), dark); lash.scale.set(.0262, .0198, .016); lash.rotation.z = PI * .04; lash.position.set(0, .001, .006); e.add(lash);
      e.position.set(s * .0445, 1.4945 - o.y, .1055 - o.z); e.rotation.y = s * .30; head.add(e); this.eyes.push(e);
      const br = new THREE.Mesh(new THREE.TorusGeometry(.036, .0042, 6, 14, 1.35), dark); br.position.set(s * .046, 1.4985 - o.y, .1125 - o.z); br.rotation.set(-.15, s * .3, PI / 2 - .675 - s * .12); head.add(br); br.userData = { y: br.position.y, r: br.rotation.z }; this['brow' + s] = br;
    }
    this.makeMouth(head, o, dark);
  }
  makeMouth(head, o, dark) {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 96; const c = cv.getContext('2d'); c.fillStyle = '#4a0f12'; c.fillRect(0, 0, 128, 96); let g = c.createRadialGradient(64, 92, 6, 64, 88, 46); g.addColorStop(0, '#e2707a'); g.addColorStop(1, '#b8434e'); c.fillStyle = g; c.beginPath(); c.ellipse(64, 92, 40, 34, 0, 0, 7); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.roundRect(14, 0, 100, 27, 9); c.fill(); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const N = 12, z = x => .1204 - 6.3 * x * x, m = this.mouth = new THREE.Group(); m.position.set(0, 1.4275 - o.y, -o.z); head.add(m); const lip = new THREE.MeshStandardMaterial({ color: '#7c3026', roughness: .45 });
    // an oval that can open, close, widen and curl at the corners
    const n = 28, P = new Float32Array((n + 1) * 3), U = new Float32Array((n + 1) * 2), I = []; for (let i = 0; i < n; i++) I.push(n, i, (i + 1) % n); const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(U, 2)); geo.setIndex(I); const inn = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); inn.frustumCulled = false; m.add(inn);
    const LP = new Float32Array(n * 2 * 3), LN = new Float32Array(n * 2 * 3), LI = []; for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; LI.push(a, b, a + 1, a + 1, b, b + 1); LN[i * 6 + 2] = LN[i * 6 + 5] = 1; } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(LP, 3)); lg.setAttribute('normal', new THREE.BufferAttribute(LN, 3)); lg.setIndex(LI); lip.side = THREE.DoubleSide; const lm = new THREE.Mesh(lg, lip); lm.frustumCulled = false; m.add(lm);
    this.setMouth = (open, wide, curl) => { const w = .0245 * wide, h = .0010 + open * .0135; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, cx = cos(a), sy = sin(a), x = cx * w, cu = curl * .0062 * (cx * cx) - .001, y = cu + (sy > 0 ? sy * h * .75 : sy * h * 1.25), zz = z(x) + .0016 - Math.abs(y) * .12; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = zz; U[i * 2] = cx * .5 + .5; U[i * 2 + 1] = .5 + sy * .5; const e = .0024 + .0008 * Math.abs(sy), q = i * 6; LP[q] = x; LP[q + 1] = y; LP[q + 2] = zz + .0006; LP[q + 3] = x + cx * e; LP[q + 4] = y + sy * e; LP[q + 5] = zz - .0002; } P[n * 3] = 0; P[n * 3 + 1] = -.001 - h * .2; P[n * 3 + 2] = z(0) + .0008; U[n * 2] = .5; U[n * 2 + 1] = .42; geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = lg.attributes.position.needsUpdate = true; inn.visible = open > .05; };
    this.setMouth(0, 1, .6); this.fc = { open: 0, wide: 1, curl: .6, br: 0, tilt: 0, syl: 0, tgt: 0, w: 1, lid: 1 }; this.mood = 'calm'; this.talk = false;
  }
  // moods: calm, happy, cross, curious, sad, awe
  faceTick(dt) {
    const f = this.fc, M = { calm: [.55, 0, 0, 1], happy: [1.25, .003, -.10, .92], cross: [-.55, -.0045, .34, .80], curious: [.15, .0065, -.06, 1.08], sad: [-.75, .003, -.36, .88], awe: [.5, .0085, -.12, 1.16] }[this.mood] || [.55, 0, 0, 1];
    if (this.talk) { f.syl -= dt; if (f.syl < 0) { const q = Math.random(); f.syl = .065 + Math.random() * .085; f.tgt = q < .2 ? .04 : .28 + Math.random() * .72; f.w = .72 + Math.random() * .42; } } else { f.tgt = this.mood === 'awe' ? .42 : 0; f.w = this.mood === 'awe' ? .7 : 1; }
    f.open = damp(f.open, f.tgt, this.talk ? 24 : 9, dt); f.wide = damp(f.wide, f.w * (this.mood === 'happy' ? 1.14 : 1), 16, dt); f.curl = damp(f.curl, M[0] * (1 - f.open * .4), 8, dt); f.br = damp(f.br, M[1] + (this.talk ? Math.max(0, sin(G.time * 3.1)) * .0018 : 0), 8, dt); f.tilt = damp(f.tilt, M[2], 8, dt); f.lid = damp(f.lid, M[3], 8, dt); this.setMouth(f.open, f.wide, f.curl);
    for (const s of [-1, 1]) { const b = this['brow' + s]; b.position.y = b.userData.y + f.br; b.rotation.z = b.userData.r + s * f.tilt; }
  }
  makeGlider() {
    const g = new THREE.Group(); this.glider = g; this.b.chest.add(g); g.position.set(0, .12, -.17); g.visible = false;
    const nx = 26, nz = 8, P = [], C = [], I = [], cA = new THREE.Color('#ef5a14'), cB = new THREE.Color('#fff2dc'), cT = new THREE.Color('#1fb9b0'), c = new THREE.Color();
    for (let i = 0; i <= nx; i++) { const x = i / nx * 2 - 1, u = Math.abs(x); for (let j = 0; j <= nz; j++) { const v = j / nz, lead = .42 - .72 * u ** 1.7 + .24 * sin(u * 3), trail = -.62 + .40 * u ** .8 - .10 * Math.abs(sin(u * PI * 3)); const z = lerp(lead, trail, v); P.push(x * 1.75, .34 * (1 - u * u) + .12 * sin(v * PI) * (1 - u) - .05, z); c.copy(v < .16 ? cB : u > .80 ? cT : Math.abs((u * 3) % 1 - .5) < .07 ? cB : cA); C.push(c.r, c.g, c.b); } }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j, b = a + nz + 1; I.push(a, a + 1, b, b, a + 1, b + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.setIndex(I); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, dress(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .7, emissive: '#5a1c04', emissiveIntensity: .35 }), { wet: .5 })); m.castShadow = true; m.position.y = .5; g.add(m);
    const spar = new THREE.MeshStandardMaterial({ color: '#e9e4da', roughness: .4 });
    for (const s of [-1, 0, 1]) { const cu = new THREE.QuadraticBezierCurve3(V3(0, 0, 0), V3(s * .5, .5, .1), V3(s * 1.25, s ? .62 : .82, s ? .02 : .25)); g.add(new THREE.Mesh(new THREE.TubeGeometry(cu, 12, .014, 6), spar)); }
    this.gliderCanvas = m;
  }
  makeRibbons() {
    this.rib = []; const mat = dress(new THREE.MeshStandardMaterial({ color: '#f04a0e', side: THREE.DoubleSide, roughness: .8, emissive: '#6a1500', emissiveIntensity: .25 }), { wet: .5 });
    for (let r = 0; r < 2; r++) { const n = 10, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 6).fill(0), 3)); const I = []; for (let i = 0; i < n - 1; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(I);
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true; this.rib.push({ n, m, p: Array.from({ length: n }, () => V3()), o: Array.from({ length: n }, () => V3()), init: false, r }); }
  }
  attach(scene) { scene.add(this.root); this.rib.forEach(r => scene.add(r.m)); }
  setState(s) { if (s === this.state) return; for (const n in this.pose) this.from[n] = this.pose[n].slice(); this.offFrom = this.off.slice(); this.blend = 0; this.state = s; this.t = 0; this.blendT = { land: .06, grind: .16, glide: .24, attack: .05, jump: .09, idle: .22 }[s] || .14; }
  attack(combo) { this.attackT = 0; this.combo = combo; }
  // inputs: speed (m/s), lean/bank values, vy
  update(dt, o) {
    this.t += dt; const t = G.time, P = {}, set = (n, x = 0, y = 0, z = 0) => P[n] = [x, y, z]; let off = [0, 0, 0]; const s = this.state, sp = o.speed || 0;
    for (const n in this.pose) P[n] = [0, 0, 0];
    const armDown = (k = 1, fl = -.35) => { set('armL', .04, 0, -.42 * k); set('armR', .04, 0, .42 * k); set('foreL', fl, 0, -.08); set('foreR', fl, 0, .08); };
    if (s === 'idle') {
      const br = sin(t * 1.9), sw = sin(t * .75); armDown(.95, -.32); P.armL[0] += br * .02; P.armR[0] += .05 - br * .02; set('hips', 0, .10, sw * .02); set('spine', .03 + br * .012, -.04, -sw * .03); set('chest', .02 + br * .018, -.06, 0); set('head', -.03 - br * .012, 0, sw * .03);
      set('thighL', -.05, .10, .05); set('thighR', .03, -.14, -.05); set('shinL', .10); set('shinR', .06); set('footL', -.05); set('footR', -.08); off[1] = -.006 + br * .003; off[0] = sw * .012; set('handR', -.15, 0, 0);
    } else if (s === 'run' || s === 'land') {
      const k = smooth(2.2, 5.4, sp), rate = lerp(.42, .232, k) * sp; this.phase += rate * dt; const p = this.phase, mix = (a, b, q) => lerp(key(a, q), key(b, q), k), A = clamp(sp / 2, .25, 1);
      for (const [S, q] of [['L', p], ['R', p + .5]]) { P['thigh' + S] = [mix(WALK.th, RUN.th, q) * A, 0, S === 'L' ? .03 : -.03]; P['shin' + S] = [mix(WALK.kn, RUN.kn, q) * A, 0, 0]; P['foot' + S] = [mix(WALK.ft, RUN.ft, q) * A, 0, 0]; }
      const c = cos(p * 2 * PI), c2 = cos(4 * PI * (p - .14)); off[1] = -lerp(.012, .040, k) * c2 - .012 - .02 * k; const sprint = smooth(6.8, 9, sp);
      set('hips', .06 * k + .05 * sprint, -c * .16 * A, sin(p * 2 * PI) * .05); set('spine', .08 * k + .08 * sprint, c * .13 * A, 0); set('chest', .07 * k + .04 * sprint, c * .22 * A, 0); set('neck', -.06 * k); set('head', -.10 * k - .08 * sprint, -c * .16 * A, 0);
      const am = lerp(.38, .82, k), fl = lerp(-.4, -1.35, k); set('armL', .12 * k + c * am, 0, -.40 + .10 * k); set('armR', .12 * k - c * am * .82, 0, .40 - .10 * k); set('foreL', fl + c * .28 * k, 0, -.12 - .25 * k); set('foreR', fl * .55 - c * .20 * k, 0, .12 + .20 * k); set('handR', clamp(.62 - P.armR[0] - P.foreR[0], 0, 1.5), 0, 0);
      if (s === 'land') { const q = 1 - smooth(0, .28, this.t); off[1] -= .13 * q; P.thighL[0] -= .55 * q; P.thighR[0] -= .45 * q; P.shinL[0] += .95 * q; P.shinR[0] += .85 * q; P.footL[0] -= .4 * q; P.footR[0] -= .4 * q; P.spine[0] += .22 * q; }
    } else if (s === 'jump' || s === 'fall') {
      const u = clamp((o.vy || 0) / 7, -1, 1), w = sin(t * 11) * .12 * (u < 0 ? 1 : 0); set('hips', .10); set('spine', .06); set('chest', -.08 * u); set('head', .12 * -u);
      set('thighL', -1.05 - .15 * u, .08, .08); set('shinL', 1.25 + .3 * u); set('thighR', .28 + .2 * u, -.05, -.06); set('shinR', .75 - .25 * u); set('footL', .3); set('footR', .5);
      set('armL', -.5 - .5 * u, 0, .32 + w - .3 * u); set('armR', .2 + .3 * u, 0, -.30 - w + .3 * u); set('foreL', -.5); set('foreR', -.55);
    } else if (s === 'glide') {
      const f = sin(t * 2.3) * .05, b = o.bank || 0; set('hips', .75 + f, 0, -b * .2); set('spine', .12); set('chest', -.10); set('neck', -.28); set('head', -.42, b * .3, 0);
      set('armL', -2.55, .1, -.10); set('armR', -2.55, -.1, .10); set('foreL', -.35); set('foreR', -.35); set('thighL', .10 + f, 0, .08); set('thighR', .28 - f, 0, -.08); set('shinL', .35 + f * 2); set('shinR', .62 - f * 2); set('footL', .7); set('footR', .7);
    } else if (s === 'grind') {
      const w = sin(t * 5.2) * .05, b = clamp(o.bank || 0, -1, 1); off[1] = -.20 + sin(t * 9) * .006; set('hips', .20, .95, b * .22); set('spine', .12, -.30, -b * .10 + w * .4); set('chest', .10, -.42, -b * .1); set('neck', -.05, -.12); set('head', -.14, -.22, 0);
      set('thighL', -.95, .30, .34); set('shinL', 1.18); set('footL', -.36, 0, -.24); set('thighR', -.50, -.38, -.52); set('shinR', .98); set('footR', -.42, 0, .30);
      set('armL', -.35 + w, 0, .55 + b * .3 + w); set('foreL', -.45); set('armR', .35 - w, 0, -.45 + b * .3 - w); set('foreR', -.55);
    } else if (s === 'zip') {
      set('hips', .55); set('spine', .05); set('chest', -.15); set('head', -.45); set('armR', -2.95, 0, .22); set('foreR', -.10); set('handR', .9); set('armL', .35, 0, .10); set('foreL', -.5); set('thighL', -.35); set('shinL', .9); set('thighR', .35); set('shinR', .7); set('footL', .5); set('footR', .6);
    } else if (s === 'sit') {
      const br = sin(t * 1.7), sw = sin(t * 2.3) * .012; off[1] = -.43; off[2] = -.02; set('hips', -.10, 0, sw); set('spine', .10 + br * .01, 0, -sw); set('chest', .08 + br * .015, .10, 0); set('neck', -.04); set('head', -.06, .12, sw); set('thighL', -1.47, .05, .06); set('shinL', 1.42); set('footL', .02); set('thighR', -1.40, -.06, -.10); set('shinR', 1.20); set('footR', .06);
      set('armL', -.55, 0, -.30); set('foreL', -.95, 0, -.45); set('armR', -.50, 0, .30); set('foreR', -.90, 0, .45); set('handR', .5);
    } else if (s === 'crouch') {
      armDown(.9, -.7); off[1] = -.40; set('hips', .32, 0, 0); set('spine', .22); set('head', -.2); set('thighL', -1.75, .15, .1); set('shinL', 2.05); set('footL', -.35); set('thighR', -.75, -.1, -.08); set('shinR', 1.95); set('footR', .1); P.armL[0] = -.9; P.armR[0] = -.7;
    } else if (s === 'hurt') { const q = 1 - smooth(0, .4, this.t); armDown(.3, -.6); set('spine', -.35 * q); set('head', .3 * q); set('thighL', -.3 * q); set('shinL', .5 * q); }
    // upper-body attack layer
    this.attackT += dt; const AT = .42; if (this.attackT < AT) {
      const q = this.attackT / AT, w = 1 - smooth(.72, 1, q), a = smooth(0, .22, q), b = smooth(.20, .52, q), L = (n, v) => { for (let i = 0; i < 3; i++) P[n][i] = lerp(P[n][i], v[i], w); };
      if (this.combo === 2) { L('chest', [lerp(-.35, .55, b), 0, 0]); L('spine', [lerp(-.2, .35, b), 0, 0]); L('armR', [lerp(-2.9 * a, -.65, b), 0, .30]); L('foreR', [lerp(-1.0, -.12, b), 0, 0]); L('armL', [lerp(-2.7 * a, -.7, b), 0, -.2]); L('foreL', [lerp(-1.1, -.3, b), 0, 0]); }
      else { const d = this.combo === 1 ? -1 : 1; L('spine', [.16, lerp(-.45, .42, b) * d, 0]); L('chest', [.1, lerp(-.75, .70, b) * d, 0]); L('armR', [-1.25, 0, lerp(-.9, .75, d > 0 ? b : 1 - b)]); L('foreR', [lerp(-1.1, -.15, b), 0, 0]); L('head', [-.05, lerp(.5, -.4, b) * d, 0]); L('armL', [.3, 0, -.1]); }
      L('handR', [.2, 0, 0]);
    }
    if (this.talk) { const a = sin(G.time * 4.3) * .5 + sin(G.time * 2.7 + 1) * .5; P.head[0] += a * .045; P.head[2] += sin(G.time * 1.9) * .035; if (s === 'idle') { P.foreL[0] -= .35 + a * .25; P.armL[0] -= .10 + a * .08; P.foreL[2] -= .12; } }
    this.lookY = damp(this.lookY, o.look || 0, 6, dt); P.head[1] += this.lookY * .6; P.neck[1] += this.lookY * .3;
    this.blend = Math.min(1, this.blend + dt / (this.blendT || .14)); const e = this.blend * this.blend * (3 - 2 * this.blend);
    for (const n in P) { const a = this.pose[n], f = this.from[n], p = P[n]; for (let i = 0; i < 3; i++) a[i] = lerp(f[i], p[i], e); this.b[n].rotation.set(a[0], a[1], a[2]); }
    for (let i = 0; i < 3; i++) this.off[i] = lerp(this.offFrom[i], off[i], e); const hr = this.b.hips.userData.rest; this.b.hips.position.set(hr.x + this.off[0], hr.y + this.off[1], hr.z + this.off[2]);
    this.body.rotation.z = damp(this.body.rotation.z, -(o.bank || 0) * (s === 'glide' ? .55 : s === 'grind' ? .22 : .16), 8, dt);
    // blink
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + Math.random() * 3; const bl = this.blink < .12 ? .12 : 1; this.eyes.forEach(e => e.children[0].scale.y = .0200 * bl * this.fc.lid); this.faceTick(dt);
    // glider unfurl
    this.glideK = damp(this.glideK, s === 'glide' ? 1 : 0, 14, dt); this.glider.visible = this.glideK > .02; if (this.glider.visible) { this.glider.scale.set(this.glideK, this.glideK, this.glideK); this.glider.rotation.x = -.95 - (P.hips[0] - .75) * .5; }
    this.root.updateMatrixWorld(true); this.cloth(dt);
  }
  cloth(dt) {
    dt = Math.min(dt, .033); const hw = V3(), side = V3(), back = V3(), m = this.b.head.matrixWorld; side.setFromMatrixColumn(m, 0); back.setFromMatrixColumn(m, 2).negate(); const o = MODELS.nell.bones.head[0];
    for (const r of this.rib) {
      hw.set(r.r ? .012 : -.012, 1.548 - o[1], -.168 - o[2]).applyMatrix4(m); if (!r.init || r.p[0].distanceTo(hw) > 3) { r.p.forEach((p, i) => { p.copy(hw).addScaledVector(back, i * .05); r.o[i].copy(p); }); r.init = true; }
      const L = r.r ? .052 : .044, w = G.wind.value; const a = V3();
      for (let i = 1; i < r.n; i++) { const p = r.p[i], q = r.o[i]; a.copy(p).sub(q).multiplyScalar(.93); q.copy(p); p.add(a); p.y -= 5.5 * dt * dt; const f = sin(G.time * 5 + i * .9 + r.r * 2) * 3.2; p.addScaledVector(back, (2.2 + f * .15) * dt * dt); p.addScaledVector(side, f * dt * dt * .9 + (r.r ? .6 : -1.4) * dt * dt * 2); p.x -= w * 2.2 * dt * dt; }
      r.p[0].copy(hw); for (let k = 0; k < 5; k++) for (let i = 1; i < r.n; i++) { a.copy(r.p[i]).sub(r.p[i - 1]); const d = a.length() || 1e-5; a.multiplyScalar((d - L) / d); if (i === 1) r.p[i].sub(a); else { a.multiplyScalar(.5); r.p[i].sub(a); r.p[i - 1].add(a); } if (k === 4) { a.copy(r.p[i]).sub(hw); } r.p[0].copy(hw); }
      const P = r.m.geometry.attributes.position, N = r.m.geometry.attributes.normal, t = V3(), wd = V3(), nn = V3();
      for (let i = 0; i < r.n; i++) { t.copy(r.p[Math.min(r.n - 1, i + 1)]).sub(r.p[Math.max(0, i - 1)]).normalize(); wd.set(0, 1, 0).addScaledVector(side, .35).addScaledVector(t, -t.y).normalize(); nn.crossVectors(t, wd).normalize(); const w2 = (.014 + .024 * smooth(0, .35, i / r.n)) * (i === r.n - 1 ? .75 : 1), x = r.p[i]; P.setXYZ(i * 2, x.x + wd.x * w2, x.y + wd.y * w2, x.z + wd.z * w2); P.setXYZ(i * 2 + 1, x.x - wd.x * w2, x.y - wd.y * w2, x.z - wd.z * w2); N.setXYZ(i * 2, nn.x, nn.y, nn.z); N.setXYZ(i * 2 + 1, nn.x, nn.y, nn.z); }
      P.needsUpdate = N.needsUpdate = true;
    }
  }
}

// ---------- Rain Rays ----------
function rayMat(adult) {
  const U = { uPh: { value: 0 }, uAmp: { value: 1 }, uGlow: { value: 0 }, uOp: { value: 1 } };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: adult ? .30 : .45, envMapIntensity: adult ? 1.2 : .9 }); m.userData.key = adult ? 'adult' : 'pip';
  const flap = `float ax=abs(position.x); float fl=pow(ax${adult ? '*.9' : '*1.9'},1.35);
    float ang=sin(uPh-ax*${adult ? '2.1' : '3.2'}+position.z*${adult ? '1.2' : '1.5'});
    transformed.y+=ang*fl*${adult ? '.42' : '.24'}*uAmp; transformed.x*=1.-abs(ang)*fl*.10*uAmp;
    float tl=max(0.,-position.z-.28); transformed.x+=sin(uPh*.7+tl*${adult ? '3.' : '7.'})*tl*.22; transformed.y+=cos(uPh*.8+tl*${adult ? '2.5' : '5.'})*tl*.16;`;
  dress(m, {
    rim: adult ? .7 : .42, wet: .4, extra: s => {
      Object.assign(s.uniforms, U); s.vertexShader = 'uniform float uPh,uAmp;varying vec3 vOp;\n' + s.vertexShader
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          { float ax=abs(position.x); float sl=cos(uPh-ax*${adult ? '2.1' : '3.2'})*pow(ax*1.5,.5)*${adult ? '.5' : '.35'}*uAmp; objectNormal.x+=sign(position.x)*sl*objectNormal.y; objectNormal=normalize(objectNormal);} `)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;' + flap);
      s.fragmentShader = 'uniform float uGlow;varying vec3 vOp;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        ${adult ? `{ float f=pow(1.-saturate(dot(normal,normalize(vViewPosition))),1.6); vec3 ir=.5+.5*cos(6.283*(f*1.1+vOp.x*.6+vOp.z*.5+vec3(0.,.33,.67))); totalEmissiveRadiance+=ir*f*.32; float bk=smoothstep(.5,.2,vColor.r); float br=0.; for(int k=0;k<2;k++){ vec2 q=vOp.xz*(k==0?11.:21.)+float(k)*7.3; vec2 id=floor(q),fq=fract(q)-.5; vec2 o=vec2(hh(id),hh(id+9.7))-.5; float rr=.10+.20*hh(id+3.1); br+=smoothstep(rr,rr*.55,length(fq-o*.45))*step(.42,hh(id+5.5)); } br=min(br,1.)*bk; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.95,1.),br*.85); totalEmissiveRadiance+=vec3(.15,.75,.9)*br*uGlow; totalEmissiveRadiance+=vColor.rgb*.10; }` : `totalEmissiveRadiance+=vColor.rgb*vec3(.10,.11,.13)+uGlow*vec3(.1,.5,.6);`}`);
    }
  });
  m.userData.U = U; return m;
}
export class Pip {
  constructor() {
    this.root = new THREE.Group(); this.in = new THREE.Group(); this.root.add(this.in); this.mat = rayMat(false); const m = new THREE.Mesh(decode(MODELS.pip.groups.ray), this.mat); m.castShadow = true; m.receiveShadow = true; this.in.add(m);
    const em = new THREE.MeshStandardMaterial({ color: '#0a0a10', roughness: .08, envMapIntensity: 1.3 }), wm = new THREE.MeshBasicMaterial({ color: '#ffffff' }); this.eyes = [];
    for (const s of [-1, 1]) { const e = new THREE.Group(); const a = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), em); a.scale.set(.0205, .0245, .013); e.add(a); const h = new THREE.Mesh(new THREE.SphereGeometry(.0065, 8, 6), wm); h.position.set(-.006, .009, .010); e.add(h); e.position.set(s * .060, .062, .2465); e.rotation.y = s * .45; this.in.add(e); this.eyes.push(e); }
    this.root.scale.setScalar(1.12); this.ph = 0; this.mode = 'follow'; this.pos = this.root.position; this.vel = V3(); this.target = V3(); this.sneeze = 9; this.happy = 0; this.blink = 1; this.yaw = 0; this.roll = 0; this.pitch = 0; this.spin = 0;
  }
  update(dt, tgt, face, speedHint = 0) {
    const d = V3().copy(tgt).sub(this.pos), L = d.length(); if (L > 60) this.pos.copy(tgt);
    const k = 5.5, dmp = 3.6; this.vel.addScaledVector(d, k * dt * 1.6).multiplyScalar(Math.exp(-dmp * dt)); const mx = 26; if (this.vel.length() > mx) this.vel.setLength(mx); this.pos.addScaledVector(this.vel, dt);
    const v = this.vel, hs = Math.hypot(v.x, v.z); let want = hs > 1.6 ? Math.atan2(v.x, v.z) : face ? Math.atan2(face.x - this.pos.x, face.z - this.pos.z) : this.yaw; let dy = ((want - this.yaw + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; this.yaw += dy * (1 - Math.exp(-7 * dt)); this.roll = damp(this.roll, clamp(-dy * .9, -.8, .8), 6, dt); this.pitch = damp(this.pitch, clamp(-v.y * .10, -.6, .6) + smooth(3, 12, hs) * .12, 6, dt);
    this.ph += dt * lerp(5, 10, smooth(1, 9, v.length())); const U = this.mat.userData.U; U.uPh.value = this.ph; U.uAmp.value = lerp(.75, 1.1, smooth(0, 6, v.length()));
    this.sneeze += dt; const q = this.sneeze; let sx = 1, sy = 1, px = 0; if (q < .55) { const a = smooth(0, .55, q); sx = 1 + a * .12; sy = 1 + a * .2; px = -a * .5; } else if (q < .8) { const a = 1 - smooth(.55, .8, q); sx = 1 + a * .2; sy = 1 - a * .3; px = a * .6; }
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt * 1.5); } this.in.scale.set(sx, sy, 1 + (1 - sy) * .5);
    this.in.rotation.set(this.pitch + px, 0, this.roll + smooth(0, 1, this.spin) * PI * 2, 'YXZ'); this.root.rotation.y = this.yaw; this.in.position.y = sin(this.ph * .5) * .05;
    this.blink -= dt; if (this.blink < 0) this.blink = 1.5 + Math.random() * 3; const b = this.blink < .11 || (q > .1 && q < .75) ? .12 : 1; this.eyes.forEach(e => e.children[0].scale.y = .0245 * b);
  }
}
export class GreatRay {
  constructor(scale = 26) { this.root = new THREE.Group(); this.mat = rayMat(true); this.mesh = new THREE.Mesh(decode(MODELS.adult.groups.ray), this.mat); this.mesh.scale.setScalar(scale); this.mesh.frustumCulled = false; this.root.add(this.mesh); this.root.visible = false; this.ph = 0;
    const em = new THREE.MeshStandardMaterial({ color: '#05060a', roughness: .05 }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.016, 14, 10), em); e.position.set(s * .132, .018, .245); this.mesh.add(e); } }
  update(dt) { this.ph += dt * 1.15; const U = this.mat.userData.U; U.uPh.value = this.ph; U.uAmp.value = 1; U.uGlow.value = .55 + .35 * sin(this.ph * 1.4); }
}

// ---------- zestlings: sprouts that wake when a garden revives ----------
const paint = (g, hex) => { g = g.index ? g.toNonIndexed() : g; const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
export { paint };
let ZG;
export class Zestlings {
  constructor(max = 40) {
    if (!ZG) { const p = [], S = (r, x, y, z, sx, sy, sz, h, w = 14) => { const g = new THREE.SphereGeometry(r, w, Math.ceil(w * .7)); g.scale(sx, sy, sz); g.translate(x, y, z); p.push(paint(g, h)); };
      S(.15, 0, .15, 0, 1, .98, 1, '#ffd21f', 18); S(.05, 0, .15, .145, .8, .5, .8, '#f08a1a', 8); S(.018, -.058, .195, .128, 1, 1.3, .7, '#1a1208', 8); S(.018, .058, .195, .128, 1, 1.3, .7, '#1a1208', 8); S(.03, -.09, .16, .112, 1, .6, .4, '#ff9a5a', 6); S(.03, .09, .16, .112, 1, .6, .4, '#ff9a5a', 6); S(.05, -.15, .13, 0, .4, 1, .9, '#f4bd10', 8); S(.05, .15, .13, 0, .4, 1, .9, '#f4bd10', 8); S(.028, -.055, .012, .04, 1.2, .5, 1.5, '#f08a1a', 6); S(.028, .055, .012, .04, 1.2, .5, 1.5, '#f08a1a', 6);
      for (const s of [-1, 1]) { const g = new THREE.SphereGeometry(.075, 10, 7); g.scale(1.25, .22, .62); g.translate(.085, 0, 0); g.rotateZ(.75); if (s < 0) g.rotateY(PI); g.translate(0, .30, 0); p.push(paint(g, s > 0 ? '#5fc21f' : '#7fda34')); }
      ZG = mergeGeometries(p); }
    this.m = new THREE.InstancedMesh(ZG, dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }), { rim: .3, wet: .5 }), max); this.m.castShadow = true; this.m.count = 0; this.m.frustumCulled = false; this.a = []; this.o = new THREE.Object3D();
  }
  spawn(x, y, z, r, n) { for (let i = 0; i < n && this.a.length < this.m.instanceMatrix.count; i++) this.a.push({ hx: x, hy: y, hz: z, r, x, z, t: -i * .16, a: Math.random() * 6.28, w: 0, yaw: Math.random() * 6, s: .85 + Math.random() * .4, tx: x, tz: z, hop: Math.random() }); this.m.count = this.a.length; }
  update(dt, pl) { this.a.forEach((z, i) => { z.t += dt; const g = smooth(0, .5, z.t); z.w -= dt; if (z.w < 0) { z.w = 1.2 + Math.random() * 2.5; const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * z.r; z.tx = z.hx + cos(a) * r; z.tz = z.hz + sin(a) * r; }
      const dx = z.tx - z.x, dz = z.tz - z.z, d = Math.hypot(dx, dz); let mv = 0; if (d > .15) { mv = 1; z.x += dx / d * dt * .9; z.z += dz / d * dt * .9; z.yaw += (((Math.atan2(dx, dz) - z.yaw + PI) % 6.283 + 6.283) % 6.283 - PI) * Math.min(1, dt * 7); } else if (pl) z.yaw += (((Math.atan2(pl.x - z.x, pl.z - z.z) - z.yaw + PI) % 6.283 + 6.283) % 6.283 - PI) * Math.min(1, dt * 4);
      z.hop += dt * (mv ? 3.2 : 1.1); const h = Math.abs(sin(z.hop * PI)), sq = 1 + (h - .5) * .22; this.o.position.set(z.x, z.hy + h * (mv ? .16 : .03) + (z.t < .8 && z.t > 0 ? sin(z.t / .8 * PI) * .9 : 0), z.z); this.o.rotation.set(0, z.yaw, 0); this.o.scale.set(z.s * g / Math.sqrt(sq), z.s * g * sq, z.s * g / Math.sqrt(sq)); this.o.updateMatrix(); this.m.setMatrixAt(i, this.o.matrix); }); this.m.instanceMatrix.needsUpdate = true; }
}

// ---------- sweeper bots: station cleaners driven haywire by the beacon ----------
export class Sweeper {
  constructor(p) {
    this.root = new THREE.Group(); this.b = new THREE.Group(); this.root.add(this.b); this.root.position.copy(p); this.home = p.clone(); this.pos = this.root.position; this.hp = 3; this.st = 'patrol'; this.t = Math.random() * 3; this.yaw = Math.random() * 6; this.ph = Math.random() * 9; this.vel = V3(); this.stun = 0; this.hit = 0; this.seed = Math.random() * 9;
    const S = Sweeper; if (!S.geo) {
      const L = (a, n = 28) => new THREE.LatheGeometry(a.map(p => new THREE.Vector2(p[0], p[1])), n), sh = [], dk = [], gl = [], br = [];
      sh.push(paint(L([[.0, .62], [.16, .60], [.33, .50], [.44, .33], [.47, .16], [.475, .10]].reverse()), '#f6f1e8')); sh.push(paint(L([[.475, -.10], [.45, -.22], [.36, -.34], [.22, -.40], [.0, -.41]].reverse()), '#ece5d8')); { const g = new THREE.TorusGeometry(.60, .055, 10, 40); g.rotateX(PI / 2); g.translate(0, -.06, 0); sh.push(paint(g, '#ef6a1a')); }
      for (let i = 0; i < 3; i++) { const g = new THREE.BoxGeometry(.16, .05, .07); g.translate(.53, -.06, 0); g.rotateY(i * PI * 2 / 3 + .5); sh.push(paint(g, '#f6f1e8')); }
      { const g = new THREE.CylinderGeometry(.455, .455, .21, 32, 1, true); dk.push(paint(g, '#141a26')); } { const g = new THREE.CylinderGeometry(.012, .016, .26, 6); g.translate(.14, .70, -.1); dk.push(paint(g, '#2a2f3d')); }
      { const g = new THREE.SphereGeometry(.035, 10, 8); g.translate(.14, .84, -.1); gl.push(paint(g, '#ffffff')); } { const g = new THREE.CylinderGeometry(.462, .462, .085, 20, 1, true, -.42, .84); gl.push(paint(g, '#ffffff')); } { const g = new THREE.TorusGeometry(.26, .018, 8, 30); g.rotateX(PI / 2); g.translate(0, -.385, 0); gl.push(paint(g, '#ffffff')); }
      for (let i = 0; i < 16; i++) { const g = new THREE.BoxGeometry(.03, .16, .012); g.rotateZ(.7); g.translate(.24, -.47, 0); g.rotateY(i / 16 * PI * 2); br.push(paint(g, i % 2 ? '#2f7fd0' : '#f1b01c')); }
      S.geo = { sh: mergeGeometries(sh), dk: mergeGeometries(dk), gl: mergeGeometries(gl), br: mergeGeometries(br) }; S.mat = { sh: dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .28 }), { rim: .3 }), dk: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .1, metalness: .3 }), br: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9 }) };
    }
    for (const k of ['sh', 'dk']) { const m = new THREE.Mesh(S.geo[k], S.mat[k]); m.castShadow = true; m.receiveShadow = true; this.b.add(m); } this.eye = new THREE.MeshBasicMaterial({ color: '#ff3a1c' }); this.b.add(new THREE.Mesh(S.geo.gl, this.eye)); this.brush = new THREE.Mesh(S.geo.br, S.mat.br); this.b.add(this.brush); this.b.scale.setScalar(1.12);
  }
  color(h, k = 1) { this.eye.color.set(h).multiplyScalar(k); }
}

// ---------- townsfolk ----------
// People are instanced; a vertex shader bends their limbs so a whole crowd costs a few draw calls.
function folkMat(kind, sit) {
  const P = { skin: [.55, .2], hair: [.65, .3], cloth: [.86, .25] }[kind], m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: P[0], envMapIntensity: .9 }), y0 = sit ? '-.42' : '0.'; m.userData.key = 'folk' + kind + sit;
  return dress(m, { rim: P[1], wet: .7, extra: s => {
    s.vertexShader = 'uniform float uTime;attribute float aP;attribute vec4 iA,iB;varying vec3 vRp;varying float vSd;\nmat2 r2(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vRp=position; vSd=iB.z; { vec3 p=transformed; float yo=${y0},ph=iA.x,wk=iA.y,wv=iA.z,tk=iA.w; float t=uTime*1.6+iB.z*9.; float sx=sign(p.x);
        float hd=smoothstep(1.34,1.42,p.y-yo); if(hd>0.){ vec3 q=p-vec3(0.,1.38+yo,0.); q.yz=r2(iB.y*hd)*q.yz; q.xz=r2(-iB.x*hd)*q.xz; p=q+vec3(0.,1.38+yo,0.); p.y+=sin(t*4.)*.006*tk; }
        float w=sx>0.?wv:0., um=sx<0.?iB.w:0.;
        ${sit ? `if(aP>.5){ vec3 q=p-vec3(sx*.160,.80,0.); q.yz=r2(-tk*(.22+.22*sin(t*2.3+sx))*(1.-w))*q.yz; q.xy=r2(w*sx*(1.75+.30*sin(uTime*9.+iB.z*20.)))*q.xy; p=q+vec3(sx*.160,.80,0.); } p.y+=sin(t)*.004;`
      : `float lg=1.-smoothstep(.80,.92,p.y); if(lg>0.&&aP<.5){ float a=sin(ph+(sx>0.?0.:3.1416))*.50*wk; vec3 q=p-vec3(0.,.88,0.); float kn=max(0.,cos(ph+(sx>0.?0.:3.1416)))*.95*wk*(1.-smoothstep(-.46,-.36,q.y)); vec3 k=q-vec3(0.,-.42,0.); k.yz=r2(kn)*k.yz; q=k+vec3(0.,-.42,0.); q.yz=r2(-a*lg)*q.yz; p=q+vec3(0.,.88,0.); }
        if(aP>.5){ float sw=-sin(ph+(sx>0.?0.:3.1416))*.50*wk*(1.-w)*(1.-um)+tk*.3; float eb=.18+.35*wk+um*1.55+w*.35; vec3 q=p-vec3(sx*.160,1.225,0.); float e=1.-smoothstep(-.20,-.12,q.y); vec3 k=q-vec3(sx*.02,-.16,.02); k.yz=r2(-eb*e)*k.yz; q=k+vec3(sx*.02,-.16,.02); q.yz=r2(-(sw+um*.35))*q.yz; q.xy=r2(w*(2.35+.30*sin(uTime*9.+iB.z*20.)))*q.xy; p=q+vec3(sx*.160,1.225,0.); }
        p.y+=abs(cos(ph))*.030*wk-.012*wk+sin(t)*.004*step(.9,p.y);`} transformed=p; }`);
    if (kind === 'cloth') s.fragmentShader = 'varying vec3 vRp;varying float vSd;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { float y=vRp.y-(${y0}); if(y>.92){ float k=0.; if(vSd<.28) k=smoothstep(.1,.35,sin(y*118.)); else if(vSd<.42) k=smoothstep(.55,.8,sin(vRp.x*90.)*sin(y*90.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.91,.86),k*.85); } }`);
    if (kind === 'skin') s.fragmentShader = 'varying vec3 vRp;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      { vec2 f=vec2(abs(vRp.x),vRp.y-(${y0})-1.5); if(vRp.z>.05){ float bl=step(.985,fract(uTime*.23+vWp.y*0.)); float e=smoothstep(1.,.75,length((f-vec2(.040,.022))/vec2(.0135,mix(.019,.003,bl)))); float br=smoothstep(1.,.6,length((f-vec2(.041,.058-abs(f.x-.041)*.25))/vec2(.021,.0055))); float mo=smoothstep(1.,.6,length((f-vec2(0.,-.045+f.x*f.x*9.))/vec2(.028,.0055))); float ck=smoothstep(1.,0.,length((f-vec2(.062,-.016))/vec2(.026,.018))); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,.72,.66),ck*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.018,.014),max(max(e,br*.8),mo*.8)); } }`);
  } });
}
let UMB;
export function townsfolk(list) { // list: {sit, x,y,z,yaw,seed} or {walk:{f(k)->V3, len, v}}
  const g = new THREE.Group(), TOP = ['#e86a3a', '#f2c14a', '#4fa3c7', '#f4f0e6', '#d65a7a', '#6cb58a', '#8a6fc0', '#f09a6a'], HAIR = ['#241510', '#4a2c18', '#8a5a2c', '#15121a', '#c9a05a', '#6a6a72'], sets = [], o = new THREE.Object3D(), q = V3(), q2 = V3();
  for (const sit of [true, false]) { const L = list.filter(p => !!p.sit === sit); if (!L.length) continue; const D = MODELS[sit ? 'sit' : 'stand'], A = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4), Bt = new THREE.InstancedBufferAttribute(new Float32Array(L.length * 4), 4); A.setUsage(THREE.DynamicDrawUsage); Bt.setUsage(THREE.DynamicDrawUsage); const ms = [];
    L.forEach((p, i) => { const r = rng(p.seed * 77 + 5); p.r = r; p.sc = .94 + r() * .12; p.wx = .92 + Math.pow(r(), 1.6) * .34; p.sy = .90 + r() * .20; p.hat = r() > .62; p.ph = r() * 6.28; p.rnd = r(); p.wk = 0; p.wave = 0; p.wt = 0; p.cool = r() * 6; p.hy = p.hp = 0; p.tk = 0; p.base = p.yaw || 0; if (p.walk) { p.k = p.walk.k ?? r(); p.dir = r() > .5 ? 1 : -1; p.spd = p.walk.v * (.85 + r() * .3); } });
    for (const k in D.groups) { const geo = decode(D.groups[k], true), si = geo.attributes.skinIndex, ap = new Float32Array(si.count); for (let i = 0; i < si.count; i++) ap[i] = si.getX(i); geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight'); geo.setAttribute('aP', new THREE.BufferAttribute(ap, 1)); geo.setAttribute('iA', A); geo.setAttribute('iB', Bt); const m = new THREE.InstancedMesh(geo, folkMat(k, sit), L.length); m.frustumCulled = false; L.forEach((p, i) => { const r = rng(p.seed * 77 + 9), c = new THREE.Color('#fff'), t = Math.floor(r() * TOP.length), h = Math.floor(r() * HAIR.length), sk = .55 + r() * .9; if (k === 'cloth') c.set(TOP[t]).lerp(new THREE.Color('#fff'), .15); if (k === 'hair') c.set(HAIR[h]); if (k === 'skin') c.setScalar(sk); m.setColorAt(i, c); }); m.castShadow = true; m.receiveShadow = true; g.add(m); ms.push(m); }
    let um = null; if (!sit) { if (!UMB) { const a = new THREE.LatheGeometry([[0, .30], [.18, .285], [.36, .235], [.52, .14], [.60, .02], [.585, .015], [.34, .20], [0, .27]].map(p => new THREE.Vector2(...p)), 10), b = new THREE.CylinderGeometry(.012, .012, 1.02, 6); b.translate(0, -.22, 0); UMB = mergeGeometries([paint(a, '#ffffff'), paint(b, '#5a4630')]); } um = new THREE.InstancedMesh(UMB, dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: THREE.DoubleSide }), { rim: .2, wet: .5 }), L.length); um.frustumCulled = false; um.castShadow = true; um.visible = false; L.forEach((p, i) => um.setColorAt(i, new THREE.Color(TOP[(i * 3 + 1) % TOP.length]))); g.add(um); }
    const HG = new THREE.LatheGeometry([[0, .335], [.07, .33], [.112, .30], [.128, .235], [.136, .205], [.20, .19], [.27, .165], [.268, .158], [.19, .178], [.12, .19]].map(p => new THREE.Vector2(...p)), 22), hb = new THREE.CylinderGeometry(.135, .139, .032, 22, 1, true); hb.translate(0, .222, 0); const hat = new THREE.InstancedMesh(mergeGeometries([paint(HG, '#f0dcae'), paint(hb, '#c8503a')]), dress(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), { rim: .3 }), L.length); hat.frustumCulled = false; hat.castShadow = hat.receiveShadow = true; L.forEach((p, i) => hat.setColorAt(i, new THREE.Color(['#fff', '#ffe9d0', '#cfe6ff'][i % 3]))); g.add(hat); sets.push({ hat, L, A, B: Bt, ms, um, sit }); }
  // pl = Nell's position, pip = Pip's position
  g.userData.list = list; g.userData.update = (dt, pl, pip, onWave) => { const st = smooth(.35, .8, G.storm.value);
    for (const S of sets) { S.L.forEach((p, i) => { let want = 0;
        if (p.walk) { const w = p.walk; w.f(p.k, q); const dp = Math.hypot(q.x - pl.x, q.z - pl.z); want = dp < 1.5 || p.wave > .4 ? 0 : 1; p.wk = damp(p.wk, want, 5, dt); p.k += p.dir * p.spd * p.wk * dt / w.len; if (p.k > 1) { p.k = 1; p.dir = -1; } if (p.k < 0) { p.k = 0; p.dir = 1; } w.f(clamp(p.k + p.dir * .4 / w.len, -.01, 1.01), q2); p.x = q.x; p.y = q.y; p.z = q.z; const y = Math.hypot(q2.x - q.x, q2.z - q.z) > .01 ? Math.atan2(q2.x - q.x, q2.z - q.z) : p.yaw ?? 0; p.yaw = (p.yaw ?? y) + ((((y - (p.yaw ?? y)) % 6.2832) + 9.4248) % 6.2832 - PI) * Math.min(1, dt * 5); p.ph += dt * p.spd * p.wk * 4.4; }
        const d = Math.hypot(p.x - pip.x, p.z - pip.z); p.cool -= dt; if (d < 8 && p.cool < 0) { p.cool = 9 + p.rnd * 12; if (p.rnd > .22 || d < 4) { p.wt = 2.1; onWave && onWave(p, d); } } p.wt -= dt; p.wave = damp(p.wave, p.wt > 0 ? 1 : 0, 8, dt); p.tk = damp(p.tk, S.sit && d > 7 ? smooth(.1, .5, Math.sin(G.time * .5 + p.rnd * 40)) : 0, 3, dt);
        let hy = Math.sin(G.time * .33 + p.rnd * 50) * .45, hp = 0; if (d < 11) { const a = ((Math.atan2(pip.x - p.x, pip.z - p.z) - (p.yaw || 0)) % 6.2832 + 9.4248) % 6.2832 - PI; if (Math.abs(a) < 2.2) { hy = clamp(a, -1.15, 1.15); hp = -clamp(Math.atan2(pip.y - (p.y + (S.sit ? 1.1 : 1.5)), Math.max(d, .8)), -.3, .7); } } p.hy = damp(p.hy, hy, 4, dt); p.hp = damp(p.hp, hp, 4, dt);
        const um = S.sit ? 0 : st; S.A.setXYZW(i, p.ph, p.wk, p.wave, p.tk); S.B.setXYZW(i, p.hy, p.hp, p.rnd, um); o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.yaw || 0, 0); o.scale.set(p.sc * p.wx, p.sc * p.sy, p.sc * p.wx); o.updateMatrix(); for (const m of S.ms) m.setMatrixAt(i, o.matrix); if (S.hat) { const y0 = (S.sit ? .96 : 1.38) * p.sc * p.sy; o.position.y += y0 + (S.sit ? 0 : Math.abs(Math.cos(p.ph)) * .03 * p.wk); o.rotation.set(p.hp, (p.yaw || 0) + p.hy, 0, 'YXZ'); o.scale.setScalar(p.hat ? p.sc * (p.wx * .5 + .5) : .0001); o.updateMatrix(); S.hat.setMatrixAt(i, o.matrix); o.position.set(p.x, p.y, p.z); o.rotation.set(0, p.yaw || 0, 0, 'XYZ'); }
        if (S.um) { o.translateX(-.20 * p.sc); o.translateY((1.62 + .02 * Math.sin(p.ph * 2) * p.wk) * p.sc); o.translateZ(.21 * p.sc); o.scale.setScalar(Math.max(.001, um * p.sc)); o.updateMatrix(); S.um.setMatrixAt(i, o.matrix); } });
      S.A.needsUpdate = S.B.needsUpdate = true; S.ms.forEach(m => m.instanceMatrix.needsUpdate = true); S.hat.instanceMatrix.needsUpdate = true; if (S.um) { S.um.visible = st > .02; S.um.instanceMatrix.needsUpdate = true; } } };
  return g;
}
