#!/usr/bin/env node
/* Plays the levels of ../index.html without a browser and reports how hard they are.
 *
 *   node lab/blok-parkur/tools/check-levels.js            every level
 *   node lab/blok-parkur/tools/check-levels.js 12 20-24   only these levels
 *   node lab/blok-parkur/tools/check-levels.js 12 --jumps  how often each single jump works out
 *   node lab/blok-parkur/tools/check-levels.js --quick    only "can it be finished?" (fast)
 *
 * A clumsy bot looks for a good way to make each jump and then tries it with shaky hands (late jumps, crooked
 * aim). "falls" is how often it would fall on average before the flag; the numbers in brackets are the parts
 * between checkpoints. Compare levels with each other, a person falls more or less than the bot.
 * It also checks gems, keys, overlapping blocks and the "no crumbling block before something timed" rule. */
const fs = require('fs'), path = require('path'), { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const page = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const K = new Function(page.slice(page.indexOf('const LEVELS=['), page.indexOf('/* ===================== DRAWING')) + ';return{LEVELS,build,step,spawn,solid,pos,barHit,ballHit,shotHit,fireHit,ZH,H}')();
const { LEVELS, build, step, spawn, solid, pos, barHit, ballHit, shotHit, fireHit, ZH, H } = K, SHAKE = 2.4;

let seed = 1;
const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, U = (a, b) => a + rnd() * (b - a);
const N = s => { let x = 0; for (let i = 0; i < 6; i++) x += rnd(); return (x - 3) * 1.414 * s; };
const clone = S => ({ ...S, p: [...S.p], v: [...S.v], cr: { ...S.cr }, rt: { ...S.rt }, ks: { ...S.ks } });
const top = b => b.y + b.hy, o = [0, 0, 0], o2 = [0, 0, 0];
const STEADY = { wait: 0, edge: 0, obst: 0, side: 0, along: 0, turn: 0, look: 0, extra: 0, dj: 0, rel: 0 };
const shaky = timed => ({ wait: timed ? N(.09 * SHAKE) : 0, edge: N(.3 * SHAKE), obst: N(.3 * SHAKE), side: N(.13 * SHAKE), along: N(.13 * SHAKE), turn: N(.045 * SHAKE), look: N(.03 * SHAKE), extra: N(.05 * SHAKE), dj: N(.5 * SHAKE), rel: N(.02 * SHAKE) });

function ground(W, s, x, z) {
  for (const b of W.P) {
    if (b.ty === 'l' || Math.abs(b.x - x) > b.rx || Math.abs(b.z - z) > b.rz || !solid(b, s)) continue;
    pos(b, s.t, o2);
    if (Math.abs(o2[0] - x) < b.hx && Math.abs(o2[2] - z) < b.hz && Math.abs(o2[1] + b.hy - s.p[1]) < .45) return b;
  }
  return null;
}
function obstacle(W, s, ux, uz, d) {
  for (const b of W.P) {
    if (Math.abs(b.x - s.p[0]) > b.hx + 4 || Math.abs(b.z - s.p[2]) > b.hz + 4 || b.ty === 't' || b.mv || b.ty === 'G' || !solid(b, s)) continue;
    const h = top(b) - s.p[1];
    if (!(b.ty === 'l' ? h > .05 && h < .8 : h > .1 && h < 1.35)) continue;
    for (let e = .3; e <= d; e += .12) if (Math.abs(s.p[0] + ux * e - b.x) < b.hx + .25 && Math.abs(s.p[2] + uz * e - b.z) < b.hz + .25) return b;
  }
  return null;
}
const reached = (s, to) => to.ty === 'z' ? s.ev === 'boing' && s.on === to : to.ty === 'r' ? s.ev === 'ring' && s.on === to : to.ty === 'u' ? s.fan === to : to.ty === 'q' ? s.ev === 'shot' && s.on === to : to.ty === 'x' ? s.zip === to : s.g === to && (!to.key || s.ks[to.key.i]);

const danger = (W, t, x, y, z) => W.pend.some(h => ballHit(h, t, x, y, z)) || W.shots.some(h => shotHit(h, t, x, y, z)) || W.fires.some(h => fireHit(h, t, x, y, z));
// One try at getting from one block to the next. pl = the plan, nz = shaky hands, end = where the launcher 'to' throws you.
// Returns the state after landing, or null.
function attempt(W, S0, from, to, pl, nz, end) {
  const s = clone(S0), T = s.t, I = { x: 0, z: 0, jump: false }, wait = Math.max(0, pl.wait + nz.wait), edge = Math.max(-.3, pl.edge + nz.edge), look = Math.max(.03, pl.look + nz.look);
  const r = [-to.f[1], to.f[0]], limit = wait + 5 + (to.ty === 't' ? to.hy / 2 : 0) + (W.pend.length + W.shots.length + W.fires.length ? 5 : 0) + (from.ty === 'x' ? 3 : 0) + (from.ty === 'h' ? 0 : Math.max(from.hx, from.hz) / 3), small = Math.min(to.hx, to.hz), long = Math.min(1.2, Math.max(to.hx, to.hz)), swap = 'EF'.includes(to.ty) && !'EF'.includes(from.ty);
  let ok = false, hop = false;
  while (s.t - T < limit) {
    const e = s.t - T, p = s.p; I.x = I.z = 0; I.jump = false; if (s.g) hop = false;
    if (s.zip) I.jump = s.zip === from && s.zu > (pl.rel + nz.rel) * from.len; // on a rope: let go early or ride to the end
    else if (hop || swap && s.g === from && e >= wait && solid(to, s)) { I.jump = !hop && !s.jh; hop = true; } // a hop on the spot makes the colours swap
    else if (e >= wait) {
      pos(to, s.t, o); if (to.mv) { const d = Math.hypot(o[0] - p[0], o[2] - p[2]); pos(to, s.t + Math.min(.7, d / 6.4), o); }
      if (to.ty === 'x') { o[0] = to.a[0] + to.f[0] * .8; o[2] = to.a[2] + to.f[1] * .8; }
      const sd = pl.side * small + nz.side, al = pl.along * long + nz.along;
      let ax = o[0] + r[0] * sd + to.f[0] * al, az = o[2] + r[1] * sd + to.f[1] * al;
      if (s.g && s.g === from) { // walk to the spot of this block that is nearest to the target first
        pos(from, s.t, o2); const ix = Math.min(.2, from.hx * .6), iz = Math.min(.2, from.hz * .6);
        const ex = Math.max(o2[0] - from.hx + ix, Math.min(o2[0] + from.hx - ix, ax)), ez = Math.max(o2[2] - from.hz + iz, Math.min(o2[2] + from.hz - iz, az));
        if (Math.hypot(ex - p[0], ez - p[2]) > .55) { ax = ex; az = ez; }
        const h = pl.detour && W.bars.find(h => h.b === from), f = from.f;
        if (h && (p[0] - h.x) * f[0] + (p[2] - h.z) * f[1] < -.2) { ax = h.x - f[1] * pl.detour; az = h.z + f[0] * pl.detour; }
      }
      let dx = ax - p[0], dz = az - p[2]; const l = Math.hypot(dx, dz) || 1e-9, q = l > .25 ? 1 : l * 3, a = nz.turn * Math.min(1, l), c = Math.cos(a), n = Math.sin(a);
      dx /= l; dz /= l; const ux = dx * c - dz * n, uz = dx * n + dz * c; I.x = ux * q; I.z = uz * q;
      if (s.coy > 0 && s.g !== to && (!ground(W, s, p[0] + ux * edge, p[2] + uz * edge) || obstacle(W, s, ux, uz, pl.obst + nz.obst) || pl.extra > 0 && Math.abs(e - wait - pl.extra - nz.extra) < .02)) I.jump = true;
      if (!s.g && s.dj && s.coy <= 0 && !s.jh && s.v[1] < pl.dj + nz.dj) I.jump = true;
      if (s.g && W.pend.length + W.shots.length + W.fires.length) for (let t = .05; t <= pl.brake; t += .05)
        if (danger(W, s.t + t, p[0] + ux * 6.4 * t, p[1], p[2] + uz * 6.4 * t) && !danger(W, s.t + .12, p[0], p[1], p[2])) { I.x = I.z = 0; I.jump = false; break; }
    }
    if (s.g) for (const h of W.bars) if (Math.abs(h.x - p[0]) < h.L + 3 && Math.abs(h.z - p[2]) < h.L + 3 && barHit(h, s.t + look, p[0] + s.v[0] * look, p[1], p[2] + s.v[2] * look)) I.jump = true;
    step(W, s, I); if (s.ev === 'die') return null;
    if (reached(s, to)) { ok = true; break; }
  }
  if (!ok) return null;
  if (end && end !== to) { // flying: nothing to do but wait
    const T1 = s.t; I.x = I.z = 0; I.jump = false; ok = false;
    while (!ok && s.t - T1 < 8) { step(W, s, I); if (s.ev === 'die' || s.g && s.g !== end) return null; ok = reached(s, end); }
    if (!ok) return null; to = end;
  }
  const stay = /[kzrsSx]/.test(to.ty) ? 0 : to.ty === 'b' ? .12 : .3; I.x = I.z = 0; // landing counts only if the bot can stop there
  for (let i = 0; i < stay * 120; i++) {
    I.jump = false; if (s.g) for (const h of W.bars) if (barHit(h, s.t + look, s.p[0] + s.v[0] * look, s.p[1], s.p[2] + s.v[2] * look)) I.jump = true;
    step(W, s, I); if (s.ev === 'die') return null;
  }
  return stay && to.ty !== 'u' && !W.bars.some(h => h.b === to) && s.g !== to ? null : s;
}
const timed = b => !!(b.mv || 'ABsSu'.includes(b.ty) || /[dDpPqQaA]/.test(b.fl));
function plan(from, to, tm, swim, hurry) {
  const q = rnd(); let wait = q < .8 ? 0 : U(0, .4);
  if (from.ty === 'z') wait = q < .5 ? 0 : tm ? U(0, 4) : U(0, .4); else if ('rh'.includes(from.ty)) wait = q < .7 ? 0 : U(0, .4); else if (from.ty === 'x' || hurry && !tm) wait = 0; else if (from.ty === 'k') wait = q < .8 ? 0 : U(0, .3);
  else if (from.ty === 'u') wait = U(.1, 3.4); else if ('sS'.includes(from.ty)) wait = q < .6 ? 0 : U(0, 1.2); else if (tm) wait = q < .2 ? 0 : U(0, 5);
  return { wait, edge: U(-.28, from.ty === 'h' ? 1.2 : .75), obst: U(.35, 1.9), side: U(-.3, .3), along: U(-.45, .45), extra: rnd() < .22 ? U(.02, 1.6) : -9, look: U(.08, .3), brake: U(.15, .6), dj: swim && rnd() < .7 ? U(-9, 4) : -99, rel: rnd() < .5 ? U(.75, 1) : U(.35, 1.5), detour: /[dD]/.test(from.fl) && rnd() < .6 ? (rnd() < .5 ? -1 : 1) * U(.8, 2.2) : 0 };
}
function nearby(W, a, b) {
  const x0 = Math.min(a.x, b.x) - 16, x1 = Math.max(a.x, b.x) + 16, z0 = Math.min(a.z, b.z) - 16, z1 = Math.max(a.z, b.z) + 16;
  const f = p => p.x + (p.hx || 0) > x0 && p.x - (p.hx || 0) < x1 && p.z + (p.hz || 0) > z0 && p.z - (p.hz || 0) < z1;
  return { ...W, P: W.P.filter(f), rings: W.rings.filter(f), fans: W.fans.filter(f), bars: W.bars.filter(f), pend: W.pend.filter(f), shots: W.shots.filter(f), fires: W.fires.filter(f), zips: W.zips.filter(f) };
}
function think(W0, S, a, b, first, end = b) { // finds a way that works, then picks the one that forgives shaky hands the most
  const W = nearby(W0, a, end), tm = timed(a) || timed(b) || timed(end), good = [];
  for (let i = 0; i < (tm ? 330 : 150) && good.length < (first ? 1 : 9); i++) { const pl = plan(a, b, tm, W.swim, W.chase), r = attempt(W, S, a, b, pl, STEADY, end); if (r) good.push({ pl, r }); }
  if (!good.length) for (let i = 0; i < 1500 && good.length < (first ? 1 : 3); i++) { const pl = plan(a, b, !W.chase, W.swim, W.chase), r = attempt(W, S, a, b, pl, STEADY, end); if (r) good.push({ pl, r }); }
  if (first || !good.length) return { W, tm, best: good[0] };
  for (const g of good) { g.k = 0; for (let i = 0; i < 6; i++) if (attempt(W, S, a, b, g.pl, shaky(tm), end)) g.k++; }
  return { W, tm, best: good.sort((x, y) => y.k - x.k)[0] };
}
const name = b => (b.pi !== undefined ? '#' + b.pi : '*' + (b.from.pi ?? '+')) + b.ty + b.fl;
function overlaps(W) {
  const out = [], reach = (b, i) => (b.mv ? Math.abs(b.mv[i]) : 0) + (b.mw ? Math.abs(b.mw[i]) : 0), A = W.P.filter(b => b.ty !== 'l' && b.ty !== 'G' && !b.fl.includes('x'));
  for (const a of A) for (const b of A) if (a !== b && top(a) <= top(b) && (a.id < b.id || top(a) < top(b)) && Math.abs(a.x - b.x) < a.hx + b.hx + reach(a, 0) + reach(b, 0) + .25 && Math.abs(a.z - b.z) < a.hz + b.hz + reach(a, 2) + reach(b, 2) + .25) {
    const room = b.y - b.hy - reach(b, 1) - top(a) - reach(a, 1), next = a.pi !== undefined && b.pi !== undefined && Math.abs(a.pi - b.pi) === 1 || b.from === a || a.from === b;
    if (room < 3.15 && !(next && !a.mv && !b.mv && (a.ty === 't' || b.ty === 't' || Math.abs(a.x - b.x) >= a.hx + b.hx - .01 || Math.abs(a.z - b.z) >= a.hz + b.hz - .01))) out.push(name(a) + ' under ' + name(b));
  }
  for (const z of W.zips) for (let u = .6; u < z.len - .3; u += .4) { // the body of someone sliding down must not touch anything
    const k = u / z.len, x = z.a[0] + (z.e[0] - z.a[0]) * k, y = z.a[1] + (z.e[1] - z.a[1]) * k - ZH, w = z.a[2] + (z.e[2] - z.a[2]) * k, b = W.P.find(b => Math.abs(b.x - x) < b.hx + .35 + reach(b, 0) && Math.abs(b.z - w) < b.hz + .35 + reach(b, 2) && y < top(b) + reach(b, 1) - .02 && y + H > b.y - b.hy - reach(b, 1));
    if (b) { out.push(name(z) + ' goes through ' + name(b)); break; }
  }
  return out;
}
function check(i, quick) {
  seed = 4000 + i * 331; const W = build(LEVELS[i]), bad = overlaps(W), parts = []; let falls = 0, time = 0; for (const k of W.keys) k.b.key = k;
  const side = b => W.P.filter(x => x.from === b), chain = b => { const c = [b]; for (let n = side(b)[0]; n; n = side(n)[0]) c.push(n); return c; };
  const segs = [[W.path[0]]], gems = [], jumps = [];
  W.path.forEach((m, k) => {
    const s = segs[segs.length - 1]; if (k) s.push(m);
    for (const b of side(m)) { const c = chain(b), e = c.findIndex(x => x.fl.includes('K')); if (e < 0) gems.push([m, c]); else { const go = c.slice(0, e + 1); s.push(...go, ...go.slice(0, -1).reverse(), m); } }
    if (m.fl.includes('c')) segs.push([m]);
    const n = W.path[k + 1]; let e = k + 1; while (W.path[e] && W.path[e].ty === 'q') e++; const to = W.path[e], hard = b => b && (b.mv || 'ABsS'.includes(b.ty));
    if (i >= 10 && m.ty === 'k' && hard(to)) bad.push(name(m) + ' crumbles right before ' + name(n)); if (m.ty === 'x' && hard(to)) bad.push('rope right before ' + name(to));
  });
  if (!W.path[W.path.length - 1].fl.includes('e')) bad.push('no finish'); if (W.gems.length !== 3) bad.push(W.gems.length + ' gems');
  const keys = b => { const o = {}; for (const k of W.keys) if (k.b.id < b.id) o[k.i] = 1; return o; }, M = quick ? 8 : 12, Q = quick ? 1 : 8;
  for (const seg of segs) {
    if (seg.length < 2) continue; let P = 1, stuck = null;
    let pool = Array.from({ length: M }, () => { const s = spawn(seg[0]); s.t = s.t0 = rnd() * 30; s.ks = keys(seg[0]); return s; });
    for (let k = 1, e; k < seg.length && !stuck; k = e + 1) {
      for (e = k; seg[e].ty === 'q';) e++; // a launcher and the block it throws you onto count as one jump
      let done = []; for (let again = 0; again < (quick ? 4 : 1) && !done.length; again++) for (const s of pool) { const h = think(W, s, seg[k - 1], seg[k], quick, seg[e]); for (let q = 0; q < Q; q++) { const r = h.best && (quick ? h.best.r : attempt(h.W, s, seg[k - 1], seg[k], h.best.pl, shaky(h.tm), seg[e])); if (r) done.push(r); } }
      if (!done.length) stuck = name(seg[k - 1]) + ' -> ' + name(seg[k]); else { const p = done.length / (pool.length * Q); P *= p; jumps.push({ s: segs.indexOf(seg), n: name(seg[e]), p, to: seg[k].id, end: seg[e].id }); pool = Array.from({ length: M }, (_, j) => clone(done[(j + rnd()) * done.length / M | 0])); }
    }
    if (stuck) { bad.push('no way: ' + stuck); parts.push('?'); continue; }
    falls += 1 / P - 1; parts.push((1 / P - 1).toFixed(1)); time += pool.reduce((a, s) => a + s.t - s.t0, 0) / M;
  }
  for (const [m, c] of gems) { let ok = false; for (let t = 0; t < 6 && !ok; t++) { let s = spawn(m), a = m; s.t = t * 1.1 + 3; ok = true; for (const b of c) { const h = think(W, s, a, b, true); if (!h.best) { ok = false; break; } s = h.best.r; a = b; } } if (!ok) bad.push('gem out of reach at ' + name(m)); }
  return { i, blocks: W.path.length, falls, parts, time, bad, jumps };
}

if (isMainThread) {
  const args = process.argv.slice(2), quick = args.includes('--quick'), each = args.includes('--jumps'), list = args.filter(a => /^\d/.test(a)).flatMap(a => { const [x, y] = a.split('-').map(Number); return Array.from({ length: (y || x) - x + 1 }, (_, i) => x + i - 1); }), todo = list.length ? list : LEVELS.map((_, i) => i);
  const res = [], cpus = Math.min(todo.length, Math.max(2, require('os').cpus().length)); let next = 0, live = cpus;
  const done = () => {
    let problems = 0; for (const r of res.sort((a, b) => a.i - b.i)) { problems += r.bad.length; console.log(`${String(r.i + 1).padStart(3)} ${LEVELS[r.i].name.padEnd(18)} ${quick ? '' : `falls ${r.falls.toFixed(1).padStart(5)}  [${r.parts.join(' ')}]  `}clean run ${r.time.toFixed(0)} s, par ${LEVELS[r.i].par} s${r.bad.map(b => '\n     ! ' + b).join('')}${each ? '\n       ' + r.jumps.map(j => j.n + ' ' + Math.round(j.p * 100) + '%').join('  ') : ''}`); }
    console.log(problems ? problems + ' problem(s)' : 'All levels can be finished, all gems and keys can be reached.'); process.exitCode = problems ? 1 : 0;
  };
  for (let w = 0; w < cpus; w++) { const k = new Worker(__filename, { workerData: { quick } }), feed = () => next < todo.length ? k.postMessage(todo[next++]) : (k.terminate(), --live || done()); k.on('message', r => { res.push(r); feed(); }); k.on('error', e => { console.error(e); process.exit(1); }); feed(); }
} else parentPort.on('message', i => parentPort.postMessage(check(i, workerData.quick)));
