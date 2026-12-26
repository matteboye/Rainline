// Opening scene: Nell and Pip ride in over the bay, leave the train, and walk out of Promenade Halt.
import { THREE, G, V3, clamp, lerp, smooth } from './core.js';
import * as St from './station.js';
let run = 0; export const intro = { on: false, u: null, tick: null, ribbons: true };
const STOP = -13.3;
export function playIntro(X) { // X: { pl, pip, flags, wait, say, clear, banner, S, fade, done, camera }
  const id = ++run, { pl, pip, flags, S } = X, live = () => id === run, w = async t => { await X.wait(t); if (!live()) throw 0; }, say = async (...a) => { await X.say(...a); if (!live()) throw 0; };
  intro.on = true; pl.frozen = true; let car = null, t0 = G.time; const T = () => G.time - t0, mark = () => { t0 = G.time; };
  const shot = (fov, fn) => { pl.cut(fn, .01, fov); pl.cam.fov = fov * (X.camera.aspect < 1 ? 1.45 : 1); }, f = St.ST.t, rt = St.ST.r;
  const ride = (u0, v) => { const s = G.time; intro.tick = () => St.setTrain(u0 - (G.time - s) * v); intro.tick(); };
  const seat = () => { pl.hold = { anim: 'sit', speed: 0, fn: p => p.copy(St.inCar(-.80, .63, -.94)), yaw: () => St.atrain.cars[1].rotation.y }; pl.n.tool.visible = false; };
  const pipAt = (fn, look) => { flags.pipHold = fn; flags.pipLook = look ? look() : null; flags.pipLookFn = look; };
  (async () => {
    // 1. over the water
    St.setDoor(0); St.setInside(false); ride(330, 30); seat(); pipAt(() => St.inCar(-.9, 1.6, .2), () => St.inCar(-9, 1.6, .2)); X.air = 1; S.whoosh(); mark();
    shot(50, q => { const u = St.atrain.u, k = q.t; q.pos.copy(St.sp(u - 17 + k * 3.2, 2.0 + k * .85, St.TRACK + 25 - k * 1.7)); q.at.copy(St.sp(u + 9 - k * 2.2, 2.9 - k * .12, St.TRACK - 6)); }); X.fade(0, 1.2); await w(1.0); X.banner('Luma Bay', '7:52 in the morning'); await w(4.6);
    // 2. inside the carriage
    St.setInside(true); ride(350, 15); S.clack(); X.air = .35; mark(); let turn = 0; const win = () => St.inCar(-1.06, 1.99 + Math.sin(G.time * 2.1) * .025, .16); pipAt(win, () => turn ? St.inCar(.7, 2.0, -.5) : St.inCar(-9, 1.7, 1.4));
    shot(56, q => { const s = Math.sin(G.time * 7) * .006 + Math.sin(G.time * 2.3) * .010; q.pos.copy(St.inCar(1.12 - q.t * .022, 1.92 + s, .62 - q.t * .012)); q.at.copy(St.inCar(-1.3, 1.80 + s * .5, -.30)); });
    await w(1.5); pip.spin = 0; S.chirp(); await w(1.0); turn = 1; pl.lookL = .9; await say('Nell', 'Nose off the glass, Pip. Other people like that view too.', 3.6); turn = 0; await w(.5); S.tannoy(); await w(.9); pl.lookL = 0;
    await say('Tannoy', 'Promenade Halt. This train will terminate here, owing to a signal fault at Glasshouse Station.', 5.2); turn = 1; pl.lookL = .5; await say('Nell', 'A signal fault? I built those signals. They don’t have faults.', 3.8);
    // 3. pulling in
    St.setInside(false); X.air = .5; { const s = G.time, TT = 4.6; intro.tick = () => { const k = clamp((G.time - s) / TT); St.setTrain(STOP + 92 * Math.pow(1 - k, 2.1)); X.air = .5 * (1 - k); }; intro.tick(); } S.brake(); pl.lookL = 0;
    shot(52, q => { q.pos.copy(St.sp(-9.5 + q.t * .15, 1.05 + q.t * .05, 17.2)); q.at.copy(St.sp(12 - q.t * 1.2, 2.0, 21.4)); }); await w(4.9); intro.tick = null; St.setTrain(STOP); X.air = 0;
    // 4. doors open: Pip first, obviously
    pl.n.tool.visible = true; pl.hold = { anim: 'idle', speed: 0, fn: p => p.copy(St.sp(0, 0, 22.35)), yaw: () => St.ST.yaw }; pipAt(() => St.sp(0, 1.75, 22.2), () => St.sp(0, 1.7, 0)); shot(44, q => { q.pos.copy(St.sp(2.9 - q.t * .10, 1.35, 15.6 - q.t * .06)); q.at.copy(St.sp(-.1, 1.42, 20.6)); }); S.door(); { const s = G.time; intro.tick = () => St.setDoor(smooth(0, .9, G.time - s)); } await w(.7);
    { const s = G.time, a = St.sp(0, 1.75, 22.2), b = [a, St.sp(.1, 1.8, 20), St.sp(.8, 2.4, 18), St.sp(-.5, 2.75, 17.7), St.sp(.35, 2.6, 19.2), St.sp(1.2, 1.95, 19.3)], c = new THREE.CatmullRomCurve3(b); pipAt(() => c.getPoint(smooth(0, 2.0, G.time - s) * .999), () => St.sp(1.5, 1.6, 12)); S.chirp(); pip.spin = 1; } await w(.7);
    { const s = G.time; pl.hold = { anim: 'run', speed: 1.9, fn: p => p.copy(St.sp(0, 0, Math.max(18.6, 22.35 - (G.time - s) * 1.9))), yaw: () => St.ST.yaw }; await w(1.95); pl.hold = { anim: 'idle', speed: 0, fn: p => p.copy(St.sp(0, 0, 18.6)), yaw: () => St.ST.yaw }; }
    await w(.35); S.tannoy(); flags.pipHold = null; flags.pipLookFn = null; flags.pipLook = St.sp(3.5, 4, 15); flags.pipTo = St.sp(1.2, 2.0, 19.2); await w(1.0); S.cry(.06, 2); pip.spin = 1; pl.lookL = -.6; await w(1.3); await say('Nell', 'It’s not talking to you.', 1.9); pl.lookL = 0;
    // 5. through the hall
    intro.tick = null; pl.hold = null; pl.place(St.sp(0, .03, 18.5), St.ST.yaw); pl.autoV = .42; pl.auto = St.sp(0, 0, -3); flags.pipLook = null; const lead = () => { flags.pipTo = pl.p.clone().addScaledVector(f, 1.9).addScaledVector(rt, .95 + Math.sin(G.time * .9) * .3).add(V3(0, 1.75 + Math.sin(G.time * 1.6) * .12, 0)); }; intro.tick = lead;
    shot(58, q => { q.pos.copy(pl.p).addScaledVector(f, -lerp(1.75, 3.3, smooth(.2, 2.4, q.t))).addScaledVector(rt, -1.0 + q.t * .18).add(V3(0, .95 + q.t * .10, 0)); q.at.copy(pl.p).addScaledVector(f, 5).addScaledVector(rt, .25).add(V3(0, 1.85, 0)); }); await w(4.6);
    // 6. out front
    shot(50, q => { q.pos.copy(St.sp(3.1 - q.t * .30, .85 + q.t * .55, -13.2 - q.t * .30)); q.at.copy(St.sp(-.2, 3.1 + q.t * .12, 2)); }); await w(3.1); pl.auto = St.sp(-.3, 0, -7.2);
    // 7. the view, then hand over control
    await w(1.2); shot(58, q => { const k = smooth(0, 2.6, q.t); q.pos.copy(pl.p).addScaledVector(f, -lerp(6.5, 3.4, k)).addScaledVector(rt, lerp(-.6, .58, k)).add(V3(0, lerp(4.6, 1.9, k), 0)); q.at.copy(pl.p).addScaledVector(f, 14).addScaledVector(rt, lerp(4, 1.2, k)).add(V3(0, lerp(3.2, .8, k), 0)); }); await w(2.5); finish();
  })().catch(e => { if (e !== 0) { console.error(e); finish(); } });
  const finish = () => { run++; intro.on = false; intro.tick = null; pl.hold = null; pl.auto = null; pl.autoV = 0; pl.lookL = 0; X.air = 0; flags.pipHold = flags.pipTo = flags.pipLook = flags.pipLookFn = null; pl.n.tool.visible = true; St.setInside(false); St.setTrain(STOP); St.setDoor(1); X.done(); };
  intro.skip = finish;
}
