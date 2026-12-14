// 神笔马良：随手画 → AI 认出是什么（取第一名）→ 变成彩色的东西掉下来 → 按自己的方式动起来，并且加入合奏。
import * as AU from './audio.js';
import { CRAFT, strokeSprite, shape, mix, INK, CANDY, PCOL } from './sprites.js';
import { ZH, kindOf, craftOf, colorOf, XMAS, NUM_ZH } from './labels.js';
import { PROTO_SKETCHES } from './prototypes.js';
import { IN_TOY, followState, openAuthorSpace } from './bili.js';
import { loadModel, classify, ready, VIEWS, probs, addPrototype, digitProbs } from './recognizer.js';

const $ = s => document.querySelector(s);
const cv = $('#c'), cx = cv.getContext('2d');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[Math.floor(Math.random() * a.length)];
const easeOut = p => 1 - (1 - p) ** 3, easeInOut = p => p < .5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2;
const backOut = p => { const c = 1.9; return 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2; };
// 平滑随机：几个不同频率的正弦叠加，-1..1，同一个 seed 连续变化（不会忽左忽右地抖）
const nz = (t, seed) => (Math.sin(t * .73 + seed) + Math.sin(t * 1.37 + seed * 2.1) * .6 + Math.sin(t * 2.11 + seed * .7) * .3) / 1.9;
const GRAV = 2200, MAXOBJ = 14, IDLE_MS = 850, MAXPARTS = 600;
const SIZE_MUL = { truck: 1.2, firetruck: 1.25, bus: 1.25, 'school bus': 1.25, 'pickup truck': 1.1, house: 1.1, castle: 1.2 };
const BIG_VEHICLE = /truck|bus/;

// ?promo：录宣传片模式，固定 1280×720 逻辑尺寸、1.5 倍像素（= 1920×1080），由 promo.js 自动演示
const PROMO = /[?&]promo\b/.test(location.search);
let W = 0, H = 0, DPR = 1, maxDPR = Math.min(2, devicePixelRatio || 1), GROUND = 0, T = 0, N = 0, wind = 0, curStep = 0, shake = 0;
const objs = [], ink = [], parts = [], rings = [], vq = [];
let cur = null, recogTimer = 0, busy = false, nid = 0, lastSketch = 0, tool = 'pen';
let held = null, eraserAt = null, pointerAt = null;
let bgStars = [], tufts = [];
// 池塘：有会游的东西时出现在地面中间那条“车道”上；鱼在水里游、偶尔跳出水面，船浮在水面上
const ponds = [];
const BOAT = /boat|ship|canoe|carrier/;
const PY = () => GROUND + (H - GROUND) * .48, PRY = () => (H - GROUND) * .25;
const inPond = (p, x, m = 0) => !!p && Math.abs(x - p.x) < p.w / 2 - m;
const nearestPond = x => ponds.reduce((b, p) => !b || Math.abs(p.x - x) < Math.abs(b.x - x) ? p : b, null);
function pondFor(o) {
  const w = clamp(o.s * 3.2, 280, W * .5);
  let p = ponds.find(p => Math.abs(p.x - o.x) < (p.w + w) / 2);
  if (p) return p;
  if (ponds.length >= 3) return nearestPond(o.x);
  p = { x: clamp(o.x, w / 2 + 10, W - w / 2 - 10), w, seed: Math.random() * 10 };
  ponds.push(p); return p;
}
const swimFloor = o => o.boat ? PY() + PRY() * .05 : PY() + PRY() * .6;

/* ---------- 画布与场景（背景缓存成两张图，昼夜变化明显时才重画） ---------- */
const skyCv = document.createElement('canvas'), gndCv = document.createElement('canvas');
let bgN = -1;
function resize() {
  DPR = PROMO ? 1.5 : Math.min(maxDPR, devicePixelRatio || 1); W = PROMO ? 1280 : innerWidth; H = PROMO ? 720 : innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  for (const c of [skyCv, gndCv]) { c.width = cv.width; c.height = cv.height; }
  GROUND = Math.round(H * .76);
  bgStars = Array.from({ length: 70 }, () => [Math.random() * W, Math.random() * GROUND * .85, rnd(.8, 2.2)]);
  tufts = Array.from({ length: Math.round(W / 46) }, (_, i) => [i * 46 + rnd(0, 30), GROUND + rnd(14, H - GROUND - 10), Math.random() < .25 ? PCOL[i % 5] : null]);
  bgN = -1;
  for (const o of objs) if (o.state === 'act' && onGroundKind(o)) o.y = floorY(o);
}
addEventListener('resize', resize); resize();
const floorY = o => o.kind === 'swim' && inPond(o.pond, o.x) ? swimFloor(o) : GROUND + 10 + o.depth * (H - GROUND - 26);
const onGroundKind = o => ['drive', 'walk', 'grow', 'build', 'idle'].includes(o.kind);

function paintBackground() {
  let g = skyCv.getContext('2d'); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gr = g.createLinearGradient(0, 0, 0, GROUND);
  gr.addColorStop(0, mix('#bfe6ff', '#1c1838', N)); gr.addColorStop(1, mix('#fff6e6', '#4a3f6b', N));
  g.fillStyle = gr; g.fillRect(0, 0, W, GROUND + 2);
  if (N > .02) { g.fillStyle = '#fff8d8'; for (const [x, y, r] of bgStars) { g.globalAlpha = N * (.4 + r / 4); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.globalAlpha = 1; }
  g.fillStyle = mix('#c6ecb0', '#2b4637', N);
  g.beginPath(); g.moveTo(0, GROUND); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, GROUND - 26 - Math.sin(x / W * 5 + 1) * 22 - Math.sin(x / W * 13) * 8); g.lineTo(W, GROUND); g.fill();
  g = gndCv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, gndCv.width, gndCv.height); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  const gg = g.createLinearGradient(0, GROUND, 0, H);
  gg.addColorStop(0, mix('#8fdc6e', '#2f5a3f', N)); gg.addColorStop(1, mix('#6cc35a', '#24452f', N));
  g.fillStyle = gg; g.beginPath(); g.moveTo(0, H);
  for (let x = 0; x <= W + 16; x += 16) g.lineTo(x, GROUND + Math.sin(x * .09) * 3);
  g.lineTo(W, H); g.fill();
  g.strokeStyle = mix('#5fb34a', '#1e3a28', N); g.lineWidth = 2.5; g.lineCap = 'round';
  for (const [x, y, c] of tufts) {
    g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x - 7, y - 8); g.moveTo(x, y); g.lineTo(x, y - 11); g.moveTo(x + 5, y); g.lineTo(x + 7, y - 8); g.stroke();
    if (c) { g.fillStyle = mix(c, '#3a3350', N * .6); g.beginPath(); g.arc(x, y - 13, 3.5, 0, 7); g.fill(); }
  }
  bgN = N;
}

/* ---------- 特效 ---------- */
function spray(x, y, n, sh, cols, sp, up, g, size) {
  if (reduce) n = Math.min(n, 3);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * Math.PI * 2, v = rnd(sp * .45, sp);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g, t: 0, life: rnd(.7, 1.3), sh: Array.isArray(sh) ? sh[k % sh.length] : sh, col: cols[k % cols.length], s: rnd(size * .6, size), rot: Math.random() * 6, vr: rnd(-10, 10) });
  }
  if (parts.length > MAXPARTS) parts.splice(0, parts.length - MAXPARTS);
}
const puffAt = (x, y, col, n = 1) => { for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-20, 20), vy: rnd(-40, -10), g: -30, t: 0, life: rnd(.6, 1), sh: 'dot', col, s: rnd(4, 8), rot: 0, vr: 0 }); };
const ring = (x, y, col, R, w = 5, dur = .55) => rings.push({ x, y, t: 0, col, R, w, dur });
function drawFx(dt) {
  for (let k = rings.length - 1; k >= 0; k--) {
    const r = rings[k]; r.t += dt; const p = r.t / r.dur;
    if (p >= 1) { rings.splice(k, 1); continue; }
    cx.globalAlpha = (1 - p) * .9; cx.strokeStyle = r.col; cx.lineWidth = r.w * (1 - p) + .8;
    cx.beginPath(); cx.arc(r.x, r.y, 6 + easeOut(p) * r.R, 0, 7); cx.stroke();
  }
  for (let k = parts.length - 1; k >= 0; k--) {
    const q = parts[k]; q.t += dt;
    if (q.t >= q.life || q.y > H + 40) { parts.splice(k, 1); continue; }
    q.vy += q.g * dt; q.vx *= .985; q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vr * dt;
    const sc = q.t < .12 ? .4 + q.t / .12 * .6 : 1;
    cx.globalAlpha = 1 - (q.t / q.life) ** 2; cx.fillStyle = q.col;
    cx.save(); cx.translate(q.x, q.y); cx.rotate(q.rot); cx.scale(sc, sc); shape(cx, q.sh, q.s); cx.restore();
  }
  cx.globalAlpha = 1;
}
const pan = o => clamp((o.x / W) * 2 - 1, -.8, .8) * .7;
const tnow = () => AU.now() + .01;

/* ---------- 物体 ---------- */
function bbox(strokes) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const st of strokes) for (const [x, y] of st) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
function spawn(label, strokes) {
  const b = bbox(strokes), kind = kindOf(label), craft = craftOf(label);
  const s = clamp(Math.max(b.w, b.h) * (craft ? 1.05 : 1) * (SIZE_MUL[label] || 1), 80, Math.min(W, H) * .38);
  const o = {
    id: ++nid, label, zh: ZH[label] || label, kind, craft, s,
    x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 + s / 2, vx: 0, vy: -260, state: 'pop', t: 0, life: 0,
    dir: Math.random() < .5 ? -1 : 1, depth: (Math.floor(Math.random() * 3) + .5) / 3 + rnd(-.04, .04), seed: Math.random() * 100,
    col: CANDY[Math.floor(Math.random() * CANDY.length)], bump: 0, sq: 0, rot: 0, wheel: 0, jy: 0, jv: 0, grow: 1, gmul: 1, bounces: 0, cd: 0,
  };
  o.x = clamp(o.x, Math.min(W / 2, s * .5), Math.max(W / 2, W - s * .5));
  if (o.x < W / 3) o.dir = 1; else if (o.x > W * 2 / 3) o.dir = -1;
  o.face = o.dir;
  if (kind === 'swim') { o.boat = BOAT.test(label); o.pond = pondFor(o); }
  if (!craft) { o.sp = strokeSprite(strokes, s, kind === 'walk' || kind === 'idle', DPR, colorOf(label)); o.hgt = o.sp.h - o.sp.pad * 1.6; o.w = o.sp.w * .75; }
  else { o.hgt = s * .8; o.w = s * .85; }
  if (objs.length >= MAXOBJ) removeObj(objs[0]);
  objs.push(o);
  for (const st of strokes) for (let i = 0; i < st.length; i += 3) spray(st[i][0], st[i][1], 1, ['star', 'heart', 'dot'], CANDY, 160, 60, 300, 7);
  ring(o.x, o.y - s / 2, '#ffc93a', s * .9, 7, .6); ring(o.x, o.y - s / 2, '#ff4f8b', s * .55, 4, .45);
  AU.magic(tnow());
  showBubble(o.zh);
  if (label.startsWith('number ')) countOut(o, tnow() + .3);
  return o;
}
function removeObj(o, sound) {
  const i = objs.indexOf(o); if (i < 0) return; objs.splice(i, 1);
  if (held === o) held = null;
  spray(o.x, o.y - o.jy - o.hgt / 2, 16, ['dot', 'star'], ['#ffffff', o.col, '#ffe8f0', '#ffc93a'], 220, 80, -40, 12);
  if (sound) AU.poof(tnow(), pan(o));
}
// 每种东西“开口”的声音
function voice(o, t = tnow()) {
  const p = pan(o);
  if (o.label.startsWith('number ')) countOut(o, t);
  else if (o.label === 'santa') AU.hoho(t, .6, p);
  else if (/reindeer|sleigh|jingle bell/.test(o.label)) AU.jingle(t, .6, p);
  else if (o.craft === 'cat') AU.meow(t, 76, .6, p);
  else if (o.craft === 'pig' || o.craft === 'piggy' || o.label === 'pig') AU.oink(t, .6, p);
  else if (o.kind === 'drive') AU.horn(t, BIG_VEHICLE.test(o.label), p);
  else if (o.craft === 'bird') AU.peep(t, 88, .7, p);
  else AU.piano(t, AU.chordToneAt(curStep, Math.random(), 67, 88), .6, p);
}

// 数字小人：用中文念出来，再数 N 下（N 声铃 + N 颗星星）
function countOut(o, t = tnow()) {
  const d = +o.label.slice(-1);
  try { if (window.speechSynthesis) { const u = new SpeechSynthesisUtterance(NUM_ZH[d]); u.lang = 'zh-CN'; u.rate = .9; u.pitch = 1.4; speechSynthesis.cancel(); speechSynthesis.speak(u); } } catch (e) { }
  for (let i = 0; i < d; i++) {
    const tt = t + .45 + i * .16; AU.bell(tt, AU.pentAt(.25 + i / 12, 64, 96), .5, pan(o));
    vq.push({ t: tt, f: () => { o.bump = 1; spray(o.x + rnd(-o.s * .3, o.s * .3), o.y - o.hgt * rnd(.6, 1.1), 1, 'star', [PCOL[i % 5]], 160, 160, 200, 11); } });
  }
}
function land(o) {
  o.state = 'act'; o.life = 0; o.vy = 0; o.rot = 0;
  const k = o.kind, sz = Math.pow(o.s / 150, .35);
  if (k === 'drive') {
    o.cruise = rnd(105, 150) * sz * (BIG_VEHICLE.test(o.label) ? .7 : 1) * (o.label === 'bicycle' ? .6 : 1); o.v = 0; o.stopT = 0;
    o.nextStop = o.label === 'bus' || o.label === 'school bus' ? rnd(6, 10) : rnd(8, 16);
  }
  else if (k === 'walk') { o.base = (o.label === 'snail' ? 18 : rnd(45, 70)) * sz; o.mode = 'walk'; o.mt = rnd(2, 4); }
  else if (k === 'grow') o.grow = 0;
  else if (k === 'bounce') { o.vy = -rnd(650, 820); o.vx = o.dir * rnd(90, 170); }
  else if (k === 'build') { o.sq = .3; shake = 9; AU.kick(tnow(), .9, pan(o)); }
  else if (k === 'swim') {
    if (!ponds.includes(o.pond)) o.pond = nearestPond(o.x) || pondFor(o);
    o.speed = rnd(50, 80) * (o.boat ? .6 : 1); o.dart = 0;
    o.ws = o.boat ? clamp(PRY() * 2.4 / (o.s * .7), .45, 1) : clamp(PRY() * 1.25 / (o.s * .45), .4, 1);
    if (inPond(o.pond, o.x)) enterWater(o); else o.mode = 'flop';
  }
  else if (k === 'sky' || k === 'fly') {
    o.state = 'rise'; o.fx = o.x; o.fy = o.y; o.rt = 0; o.rdur = 1.4;
    if (o.label === 'sun' || o.label === 'moon') { if (o.p == null) o.p = .06; const [tx, ty] = arcPos(o, o.p); o.tx = tx; o.ty = ty; o.rdur = 1.8; }
    else if (k === 'sky') {
      o.tx = clamp(o.x + rnd(-80, 80), o.s / 2, W - o.s / 2); o.ty = H * rnd(.1, .3) + o.s * .5; o.vx0 = rnd(10, 22) * o.dir; o.rainT = rnd(3, 6);
      if (o.label === 'sleigh') { o.ty = H * rnd(.1, .17) + o.s * .9; o.vx0 = rnd(80, 110) * o.dir; o.giftT = rnd(6, 10); }
    }
    else if (k === 'fly') { o.baseY = H * rnd(.18, .42) + o.s * .5; o.tx = o.x + o.dir * 60; o.ty = o.baseY; o.speed = rnd(70, 110); o.mode = 'fly'; o.perchCD = rnd(4, 9); }
  }
}
// 太阳/月亮的弧线：p 0→1 是从左边地平线升起、右边落下；1→1.4 在地平线下（夜里）
function arcPos(o, p) {
  const q = clamp(p, 0, 1), top = H * .05 + o.s * .5, lowC = GROUND + o.s * .25;
  const cy = lowC - Math.sin(q * Math.PI) * (lowC - top - o.s * .1);
  return [-o.s * .3 + q * (W + o.s * .6), cy + o.s * .5];
}
const isSkyLayer = o => o.kind === 'sky' && o.state === 'act';
function wrap(o) { const m = o.s * .7; if (o.x > W + m) o.x = -m; else if (o.x < -m) o.x = W + m; }

/* ---------- 各种行为（带平滑随机，速度、方向、停顿都在合理范围里变化） ---------- */
function actDrive(o, dt) {
  const bus = o.label === 'bus' || o.label === 'school bus';
  o.nextStop -= dt;
  if (o.nextStop < 0 && o.stopT <= 0) { // 公交到站；小车偶尔停一下按喇叭
    o.stopT = bus ? rnd(1.6, 2.4) : rnd(.6, 1.2); o.nextStop = bus ? rnd(7, 11) : rnd(9, 18);
    if (bus) { AU.bell(tnow(), 84, .5, pan(o)); AU.bell(tnow() + .18, 79, .5, pan(o)); } else if (Math.random() < .6) AU.horn(tnow(), false, pan(o));
  }
  if (o.stopT > 0) o.stopT -= dt;
  const night = N > .6 ? .75 : 1;
  const target = o.stopT > 0 ? 0 : o.cruise * night * (1 + .22 * nz(o.life * .45, o.seed));
  const dv = clamp(target - o.v, -520 * dt, 200 * dt); o.v += dv;
  o.pitch = (o.pitch || 0) + ((clamp(-dv / dt / 3500, -.05, .05) * o.dir) - (o.pitch || 0)) * Math.min(1, dt * 6);
  o.rot = o.pitch; o.stopped = o.v < 5;
  o.x += o.dir * o.v * dt; o.wheel += o.dir * o.v * dt / (o.s * .12); wrap(o);
  if (o.v > 40 && Math.random() < dt * .25 && !o.jy) { o.jv = rnd(110, 200); o.sq = .06; } // 路面小坑颠一下
  if (o.v > 20 && Math.random() < dt * (BIG_VEHICLE.test(o.label) ? 5 : 3)) puffAt(o.x - o.dir * o.s * .5, o.y - o.s * .12, 'rgba(255,255,255,.8)');
}
function actWalk(o, dt) {
  o.sleep = N > .65 && o.label !== 'bat' && o.label !== 'owl';
  if (o.sleep) { o.moving = false; if (Math.random() < dt * .8) parts.push({ x: o.x + o.face * o.s * .25, y: o.y - o.hgt, vx: 12, vy: -28, g: -6, t: 0, life: 2, sh: 'z', col: '#ffffff', s: rnd(5, 8), rot: 0, vr: 0 }); return; }
  o.mt -= dt;
  if (o.mt < 0) {
    const r = Math.random();
    o.mode = r < .55 ? 'walk' : r < .8 ? 'pause' : 'hop'; o.mt = o.mode === 'walk' ? rnd(2, 5) : o.mode === 'pause' ? rnd(.8, 2) : rnd(1, 1.8);
    if (Math.random() < .3) o.dir *= -1;
    if (o.mode === 'pause' && Math.random() < .4) voice(o);
  }
  o.moving = o.mode !== 'pause';
  if (o.moving) { o.x += o.dir * o.base * (o.mode === 'hop' ? 1.4 : 1) * (1 + .3 * nz(o.life * .6, o.seed)) * dt; wrap(o); }
  if (o.mode === 'hop' && !o.jy && !o.jv) { o.jv = rnd(380, 520); o.sq = -.08; }
}
function perchSpot(p) { return [p.x + (p.craft === 'tree' ? rnd(-.15, .15) * p.s : 0), p.y - p.hgt * (p.craft === 'house' ? 1.12 : 1.02) * (p.gmul || 1)]; }
function actFly(o, dt) {
  if (o.mode === 'fly') {
    o.x += (o.dir * o.speed * (1 + .35 * nz(o.life * .5, o.seed)) + wind * .6) * dt; wrap(o);
    o.baseY = clamp(o.baseY + nz(o.life * .3, o.seed + 5) * 40 * dt, H * .1 + o.s * .5, GROUND - o.s * .4);
    o.y = o.baseY + Math.sin(o.life * 1.7 + o.seed) * o.s * .25; o.rot = Math.cos(o.life * 1.7 + o.seed) * .12 * o.dir;
    if (Math.random() < dt * .04) o.dir *= -1;
    o.perchCD -= dt;
    if (o.perchCD < 0 && o.craft === 'bird') { // 找棵树或房顶落一会儿
      const spots = objs.filter(p => p.state === 'act' && (p.craft === 'tree' || p.craft === 'house') && !objs.some(q => q.perchOn === p));
      if (spots.length) { o.perchOn = pick(spots); o.mode = 'toPerch'; } else o.perchCD = rnd(4, 8);
    }
  } else if (o.mode === 'toPerch' || o.mode === 'perched') {
    const p = o.perchOn;
    if (!p || !objs.includes(p)) { o.mode = 'fly'; o.perched = false; o.perchOn = null; o.perchCD = rnd(4, 8); return; }
    if (!o.spot) o.spot = perchSpot(p);
    const [tx, ty] = o.spot;
    if (o.mode === 'toPerch') {
      const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy), v = Math.min(d, 150 * dt);
      o.x += dx / (d || 1) * v; o.y += dy / (d || 1) * v; if (Math.abs(dx) > 2) o.dir = Math.sign(dx); o.rot = 0;
      if (d < 3) { o.mode = 'perched'; o.perched = true; o.pt = rnd(3, 6); o.sq = .15; AU.peep(tnow(), 91, .5, pan(o)); }
    } else {
      o.x = tx; o.y = ty; o.pt -= dt;
      if (Math.random() < dt * .4) o.dir *= -1; // 东张西望
      if (o.pt < 0) { o.mode = 'fly'; o.perched = false; o.perchOn = null; o.spot = null; o.baseY = o.y - 60; o.perchCD = rnd(6, 12); o.jv = 0; }
    }
  }
}
function splash(x, size, o) {
  const y = PY() - PRY() * .1;
  ring(x, y, 'rgba(255,255,255,.9)', 40 * size, 4, .5); ring(x, y, '#6fb8ff', 70 * size, 3, .7);
  spray(x, y, Math.round(10 * size) + 4, 'dot', ['#6fb8ff', '#bfe6ff', '#ffffff'], 220 * Math.sqrt(size), 260, 900, 6);
  AU.splash(tnow(), clamp(size, .4, 1.2), o ? pan(o) : 0);
}
function enterWater(o) {
  o.mode = 'swim'; o.rot = 0; o.y = swimFloor(o); o.jy = 0; o.jv = 0; o.out = false;
  splash(o.x, clamp(o.s / 120, .5, 1.2), o);
}
function actSwim(o, dt) {
  if (!ponds.includes(o.pond)) { o.pond = nearestPond(o.x) || pondFor(o); if (!inPond(o.pond, o.x)) o.mode = 'flop'; }
  const P = o.pond;
  if (o.mode === 'flop') { // 在岸上：一蹦一蹦跳回水里
    const d = Math.sign(P.x - o.x) || 1; o.dir = d;
    if (!o.jy && !o.jv) { o.jv = rnd(380, 520); o.sq = .2; AU.block(tnow(), .4, 1300, pan(o)); }
    if (o.jy > 0) o.x += d * 160 * dt;
    o.rot = Math.sin(o.life * 14) * .4;
    if (inPond(P, o.x, o.s * .25 * o.ws) && o.jv < 0) enterWater(o);
    return;
  }
  const lim = Math.max(10, P.w / 2 - o.s * .45 * o.ws);
  if (!o.boat) { if (o.dart <= .01 && Math.random() < dt * .15) o.dart = 1; o.dart *= Math.exp(-dt * 2.2); }
  o.x += o.dir * o.speed * (1 + 2.2 * (o.dart || 0) + .3 * nz(o.life * .5, o.seed)) * dt;
  if (o.x > P.x + lim) { o.x = P.x + lim; o.dir = -1; } else if (o.x < P.x - lim) { o.x = P.x - lim; o.dir = 1; }
  if (Math.random() < dt * .05) o.dir *= -1;
  o.y = swimFloor(o) + (o.boat ? Math.sin(o.life * 2 + o.seed) * 2 : Math.sin(o.life * 1.3 + o.seed) * PRY() * .12);
  if (o.boat) {
    o.rot = Math.sin(o.life * 1.7 + o.seed) * .06;
    if (Math.random() < dt * 4) puffAt(o.x - o.dir * o.s * .3 * o.ws, PY() - 2, 'rgba(255,255,255,.85)');
    return;
  }
  if (o.out) { // 跳出水面：头随抛物线上扬/下栽
    o.rot = -clamp(o.jv / 900, -.9, .9) * o.dir;
    if (!o.jy && !o.jv) { o.out = false; o.rot = 0; splash(o.x, clamp(o.s / 140, .4, 1), o); }
    return;
  }
  o.rot = -Math.cos(o.life * 1.3 + o.seed) * .15 * o.dir;
  if (Math.random() < dt * .1) { o.jv = rnd(650, 850); o.out = true; splash(o.x, clamp(o.s / 160, .4, .9), o); }
  if (Math.random() < dt * 1.5) parts.push({ x: o.x + o.dir * o.s * .3 * o.ws, y: o.y - o.s * .3 * o.ws, vx: rnd(-8, 8), vy: -40, g: -10, t: 0, life: .9, sh: 'dot', col: 'rgba(255,255,255,.8)', s: rnd(2, 4), rot: 0, vr: 0 });
}
function actBounce(o, dt) {
  o.vy += GRAV * dt; o.vx += wind * .15 * dt; o.y += o.vy * dt; o.x += o.vx * dt; o.rot += o.vx * dt / (o.s * .5);
  if (o.x < o.s / 2) { o.x = o.s / 2; o.vx = Math.abs(o.vx); } else if (o.x > W - o.s / 2) { o.x = W - o.s / 2; o.vx = -Math.abs(o.vx); }
  const fl = floorY(o);
  if (o.y >= fl) {
    // 每次落地弹性系数略有不同（地面不平），能量不够就自己再蹦高一点
    o.y = fl; o.vy = -Math.max(Math.abs(o.vy) * rnd(.7, .86), rnd(520, 820)); o.sq = .28;
    o.vx = clamp(o.vx + rnd(-40, 40), -230, 230); if (Math.abs(o.vx) < 50) o.vx = (o.vx < 0 ? -1 : 1) * 60;
    if ((o.noteCD || 0) < T) {
      o.noteCD = T + .12;
      AU.piano(tnow(), AU.chordToneAt(curStep, clamp(1 - o.x / W, 0, 1), 64, 88), .55, pan(o)); ring(o.x, o.y, o.col, o.s * .6, 5, .5);
      spray(o.x, o.y, 5, ['star', 'dot'], [o.col, '#ffffff', '#ffc93a'], 200, 100, 600, 8);
    }
  }
}
function actSky(o, dt) {
  if (o.label === 'sun' || o.label === 'moon') {
    o.p += dt / (o.label === 'sun' ? 26 : 32); if (o.p > 1.4) o.p -= 1.4;
    [o.x, o.y] = arcPos(o, o.p); return;
  }
  o.x += (o.vx0 * (1 + .4 * nz(o.life * .2, o.seed)) + wind) * dt; wrap(o); o.y = o.ty + Math.sin(o.t * .8 + o.seed) * 6;
  if (o.label === 'sleigh') { // 雪橇：上下起伏，拖一串星星，时不时往下扔礼物
    o.y = o.ty + Math.sin(o.t * 1.6 + o.seed) * 14;
    if (Math.random() < dt * 22) parts.push({ x: o.x - o.dir * o.s * .45, y: o.y - o.s * rnd(.15, .35), vx: -o.dir * rnd(10, 40), vy: rnd(-10, 20), g: 30, t: 0, life: rnd(.8, 1.4), sh: Math.random() < .5 ? 'star' : 'dot', col: pick(['#ffd84d', '#ffffff', '#ff8fb0', '#9ee6ff']), s: rnd(4, 8), rot: 0, vr: rnd(-4, 4) });
    o.giftT -= dt;
    if (o.giftT < 0 && o.x > W * .1 && o.x < W * .9) { o.giftT = rnd(9, 15); if (objs.filter(q => q.label === 'gift').length < 3) dropGift(o); }
  }
  if (o.label === 'snowflake' && Math.random() < dt * 18) // 雪花：满屏飘雪
    parts.push({ x: rnd(0, W), y: -8, vx: wind * .6 + rnd(-12, 12), vy: rnd(40, 70), g: 4, t: 0, life: (H + 20) / 60, sh: Math.random() < .25 ? 'star' : 'dot', col: pick(['#ffffff', '#d6efff', '#b8e0ff']), s: rnd(4, 7), rot: 0, vr: rnd(-1, 1) });
  if (o.label === 'cloud' || o.label === 'rain') {
    o.rainT -= dt;
    if (o.rainT < 0) { o.rain = 3.2; o.rainT = rnd(7, 13); }
    if (o.rain > 0) {
      o.rain -= dt;
      if (Math.random() < dt * 30) parts.push({ x: o.x + rnd(-o.s * .35, o.s * .35), y: o.y - o.s * .1, vx: wind * .5, vy: 260, g: 600, t: 0, life: 1.4, sh: 'dot', col: '#6fb8ff', s: 4, rot: 0, vr: 0 });
      // 下雨浇到的花草树木会长大一点
      for (const p of objs) if (p.kind === 'grow' && p.state === 'act' && Math.abs(p.x - o.x) < o.s * .5 && p.gmul < 1.35) {
        p.gmul = Math.min(1.35, p.gmul + dt * .05); if (Math.random() < dt * 3) spray(p.x, p.y - p.hgt * p.gmul, 1, 'heart', ['#5ad08a', '#33c07a'], 60, 60, 60, 6);
      }
    }
  }
}

/* ---------- 互动：地上的东西会互相碰到 ---------- */
const STATIC = new Set(['grow', 'build', 'idle']);
// 换到另一条车道（三条车道之一），update 里慢慢挪过去
function changeLane(o) {
  const cur = Math.floor(clamp(o.depth, 0, .999) * 3), opts = [0, 1, 2].filter(l => l !== cur);
  o.laneTo = (pick(opts) + .5) / 3 + rnd(-.04, .04);
}
function collide() {
  const g = objs.filter(o => o.state === 'act' && (onGroundKind(o) || o.kind === 'bounce') && o !== held);
  for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
    let a = g[i], b = g[j];
    if (a.cd > 0 || b.cd > 0) continue;
    if (Math.abs(a.x - b.x) > (a.w + b.w) * .42) continue;
    if (a.kind === 'bounce' || b.kind === 'bounce') {
      // 球：同一条“车道”（落点深度相近），并且球的高度碰得到对方
      const ball = a.kind === 'bounce' ? a : b, other = ball === a ? b : a;
      if (Math.abs(floorY(ball) - (other.kind === 'bounce' ? floorY(other) : other.y)) > 30) continue;
      if (ball.y < (other.kind === 'bounce' ? other.y - other.hgt : other.y - other.jy - other.hgt)) continue;
    } else {
      if (Math.abs(a.y - b.y) > 16) continue;
      if (a.jy > a.s * .25 || b.jy > b.s * .25) continue; // 跳在空中的越过去
    }
    if (STATIC.has(a.kind) && !STATIC.has(b.kind)) [a, b] = [b, a];
    if (b.kind === 'drive' && a.kind === 'walk') [a, b] = [b, a];
    const side = Math.sign(a.x - b.x) || 1, t = tnow();
    a.cd = .7; b.cd = .7;
    if (a.kind === 'bounce' || b.kind === 'bounce') {
      const ball = a.kind === 'bounce' ? a : b, other = ball === a ? b : a;
      ball.vx = Math.sign(ball.x - other.x || 1) * Math.max(120, Math.abs(ball.vx)); ball.vy = Math.min(ball.vy, -500);
      other.bump = 1; if (other.kind === 'walk' || other.kind === 'drive') { other.jv = 420; voice(other, t + .02); }
      AU.block(t, .6, 880, pan(ball)); spray(ball.x, ball.y - ball.s * .4, 6, 'star', ['#ffc93a', '#ffffff'], 200, 80, 300, 8);
      if (other.kind === 'bounce') other.vx = -ball.vx;
      continue;
    }
    if (a.kind === 'drive' && b.kind === 'drive') {
      if (a.dir !== b.dir) { // 迎面相撞：都往回倒、弹一下
        a.dir = side; b.dir = -side; a.v *= .3; b.v *= .3; a.jv = 360; b.jv = 360;
        changeLane(a.s < b.s ? a : b);
        AU.horn(t, BIG_VEHICLE.test(a.label), pan(a)); AU.horn(t + .25, BIG_VEHICLE.test(b.label), pan(b));
        spray((a.x + b.x) / 2, a.y - a.s * .4, 12, ['star', 'heart'], ['#ffc93a', '#ff4f8b', '#ffffff'], 260, 120, 500, 10); shake = 5;
      } else { const rear = (b.x - a.x) * a.dir > 0 ? a : b; rear.v = 0; rear.stopT = rnd(.8, 1.4); AU.horn(t, BIG_VEHICLE.test(rear.label), pan(rear)); rear.cd = 1.6; }
      continue;
    }
    if (a.kind === 'drive' && b.kind === 'walk') { // 车碰到小动物：小动物吓得跳起来往前跑，车急刹按喇叭
      b.jv = 680; b.dir = a.dir; b.mode = 'hop'; b.mt = 1.2; b.sleep = false; a.v *= .2; a.stopT = .5;
      AU.horn(t, BIG_VEHICLE.test(a.label), pan(a)); voice(b, t + .15); spray(b.x, b.y - b.hgt, 6, 'star', ['#ffc93a'], 160, 120, 400, 8);
      continue;
    }
    if (a.kind === 'walk' && b.kind === 'walk') { // 两个小动物碰面：打招呼、冒爱心，然后各走各的
      a.dir = side; b.dir = -side; a.jv = 300; b.jv = 300; a.mode = b.mode = 'walk'; a.mt = b.mt = rnd(2, 4);
      voice(a, t); voice(b, t + .3); if (Math.random() < .5) changeLane(a); spray((a.x + b.x) / 2, a.y - Math.max(a.hgt, b.hgt), 5, 'heart', ['#ff4f8b', '#ff8fb1'], 90, 140, 60, 9);
      continue;
    }
    if (STATIC.has(b.kind) && (a.kind === 'drive' || a.kind === 'walk')) { // 碰到不动的东西：矮的跳过去，高的掉头
      if (b.hgt < a.hgt * 1.3) { a.jv = a.kind === 'drive' ? 620 : 560; a.cd = 1.2; b.bump = 1; AU.pluck(t, AU.chordToneAt(curStep, .7, 67, 88), .5, pan(a)); }
      else { a.dir = side; if (a.kind === 'drive') { a.v *= .4; AU.horn(t, BIG_VEHICLE.test(a.label), pan(a), false); } b.bump = 1; }
      continue;
    }
    a.cd = 0; b.cd = 0;
  }
}

function update(dt) {
  const suns = objs.filter(o => o.label === 'sun' && o.state === 'act');
  let day = 1;
  if (suns.length) day = Math.max(...suns.map(o => o.p < 1 ? clamp(Math.sin(o.p * Math.PI) * 2.4, 0, 1) : 0));
  N += ((1 - day) - N) * Math.min(1, dt * 1.5);
  wind = nz(T * .12, 3) * 22;

  for (const o of [...objs]) {
    o.t += dt; o.life += dt; o.night = N; o.cd = Math.max(0, o.cd - dt);
    o.bump *= Math.exp(-dt * 7); o.sq *= Math.exp(-dt * 9);
    o.face += (o.dir - o.face) * Math.min(1, dt * 9);
    if (o.jv || o.jy) { o.jv -= GRAV * dt; o.jy += o.jv * dt; if (o.jy <= 0) { o.jy = 0; o.jv = 0; o.sq = .12; } }
    if (o.state === 'held') continue;
    if (o.draw != null && o.draw < 1) { // 礼物包里的东西：先一笔一笔“画”出来
      o.draw = Math.min(1, o.draw + dt / .95); o.t = 0;
      const fx = o.x + (-.6 + 1.2 * o.draw) * o.s * o.face, fy = o.y - o.s * (.5 + .38 * Math.sin(o.draw * 26));
      if (Math.random() < dt * 40) spray(fx, fy, 1, ['star', 'dot'], CANDY, 70, 40, 80, 6);
      o.noteT = (o.noteT || 0) - dt; if (o.noteT < 0) { o.noteT = .09; AU.sketchNote(clamp(o.draw, 0, 1), o.x / W - .5); }
      if (o.draw >= 1) { ring(o.x, o.y - o.s / 2, '#ffc93a', o.s * .8, 6, .5); AU.magic(tnow()); }
      continue;
    }
    if (o.state === 'pop') { o.y -= 30 * dt; if (o.t > .35) o.state = 'fall'; continue; }
    if (o.state === 'fall') {
      o.vy += GRAV * dt; o.y += o.vy * dt; o.x += o.vx * dt; o.vx *= Math.exp(-dt * .4);
      o.rot += (o.spin || 0) * dt;
      if (o.x < o.s * .4) { o.x = o.s * .4; o.vx = Math.abs(o.vx) * .6; } else if (o.x > W - o.s * .4) { o.x = W - o.s * .4; o.vx = -Math.abs(o.vx) * .6; }
      if (o.y < o.hgt) { o.y = o.hgt; o.vy = Math.abs(o.vy) * .3; }
      const fl = floorY(o);
      if (o.y >= fl) {
        o.y = fl; o.spin = 0; o.rot = 0;
        if (o.kind === 'swim' && inPond(o.pond, o.x)) { land(o); continue; }
        if (o.vy > 280 && o.bounces < 3) {
          o.sq = clamp(o.vy / 2600, .1, .35); o.bounces++; o.vx *= .6;
          if (o.bounces === 1) { AU.thud(tnow(), clamp(o.s / 220, .3, 1), pan(o)); spray(o.x, o.y, 8, 'dot', [mix('#8fdc6e', '#ffffff', .4), '#ffffff'], 160, 120, 500, 7); }
          o.vy *= -rnd(.3, .42);
          if (o.kind === 'bounce') land(o);
        } else land(o);
      }
      continue;
    }
    if (o.state === 'rise') {
      o.rt += dt; const p = easeInOut(clamp(o.rt / o.rdur, 0, 1));
      o.x = o.fx + (o.tx - o.fx) * p; o.y = o.fy + (o.ty - o.fy) * p - Math.sin(p * Math.PI) * 60;
      if (p >= 1) { o.state = 'act'; o.life = 0; }
      continue;
    }
    if (onGroundKind(o) && o.laneTo == null && Math.floor(clamp(o.depth, 0, .999) * 3) === 1 && ponds.some(p => Math.abs(o.x - p.x) < p.w / 2 + o.w * .5)) changeLane(o);
    if (o.laneTo != null) { const d = o.laneTo - o.depth, st = dt * .45; if (Math.abs(d) <= st) { o.depth = o.laneTo; o.laneTo = null; } else o.depth += Math.sign(d) * st; if (onGroundKind(o)) o.y = floorY(o); }
    const k = o.kind;
    if (k === 'sky') actSky(o, dt);
    else if (k === 'drive') actDrive(o, dt);
    else if (k === 'walk') actWalk(o, dt);
    else if (k === 'fly') actFly(o, dt);
    else if (k === 'swim') actSwim(o, dt);
    else if (k === 'bounce') actBounce(o, dt);
    else if (k === 'grow') o.grow = Math.min(1, o.grow + dt / 1.3);
  }
  collide();
}

/* ---------- 合奏：每种行为一个声部，节拍对齐 ---------- */
AU.onStep((s, t) => {
  curStep = s;
  const act = objs.filter(o => o.state === 'act');
  if (!act.length) return;
  const by = k => act.filter(o => o.kind === k);
  const bump = (list, v = 1, hop = 0) => vq.push({ t, f: () => list.forEach(o => { o.bump = Math.max(o.bump, v); if (hop && !o.jy) o.jv = hop; }) });
  const b16 = s % 16;
  if (b16 === 0 && (act.length >= 2 || act.some(o => o.kind === 'sky'))) AU.pad(t, s, 16 * AU.S16);
  if (act.length >= 3 && s % 2 === 0) AU.hat(t, s % 4 === 2 ? .35 : .18, false, 0);
  // 车：贝斯（停下来的车不弹）
  const cars = by('drive').filter(o => !o.stopped);
  if (cars.length && [0, 3, 6, 8, 11, 14].includes(b16)) {
    const r = AU.root(s), big = cars.some(o => BIG_VEHICLE.test(o.label)), m = r + { 0: 0, 3: 0, 6: 7, 8: 12, 11: 7, 14: 0 }[b16] - (big && b16 === 0 ? 12 : 0);
    AU.bass(t, Math.max(28, m), .7, AU.S16 * 1.7, 0); bump(cars, .7);
  }
  const bld = by('build');
  if (bld.length) {
    if (s % 8 === 0) { AU.kick(t, .8); bump(bld, 1); }
    if (s % 8 === 4) { AU.snare(t, .55); bump(bld, .6); }
    if (bld.length > 1 && s % 16 === 14) AU.kick(t, .5);
  }
  const fly = by('fly');
  if (fly.length && s % 4 === 2) {
    const o = fly[(s >> 2) % fly.length], m = AU.chordToneAt(s, ((s >> 2) % 4) / 3, 76, 96);
    if (o.craft === 'bird' && s % 16 === 2) AU.peep(t, m + 12, .6, pan(o)); else AU.bell(t, m, .5, pan(o));
    vq.push({ t, f: () => { o.bump = 1; spray(o.x, o.y - o.s * .5, 2, 'note', [PCOL[s % 5]], 80, 120, 40, 9); } });
  }
  const sw = by('swim');
  if (sw.length && (s % 4 === 0 || s % 8 === 3)) {
    const o = sw[(s >> 3) % sw.length]; AU.pluck(t, AU.pentAt(.5 + .4 * Math.sin(s / 5), 60, 84), .55, pan(o)); bump([o], .8);
  }
  const wk = by('walk').filter(o => o.moving);
  if (wk.length && s % 4 === 0) {
    AU.block(t, .35, s % 8 ? 760 : 980); bump(wk, .4);
    if (s % 32 === 16) { const o = wk[(s >> 5) % wk.length]; voice(o, t); bump([o], 1, 320); }
  }
  const gr = by('grow');
  if (gr.length && s % 8 === 0) { const o = gr[(s >> 3) % gr.length]; AU.piano(t, AU.chordToneAt(s, ((s >> 3) % 3) / 2 * .6 + .2, 60, 84), .5, pan(o)); bump([o], 1); }
  for (const o of act) if (o.label === 'star' && s % 2 === 0 && Math.random() < .14) { AU.bell(t, AU.chordToneAt(s, Math.random(), 84, 100), .35, pan(o)); bump([o], 1); }
  for (const o of act) if (o.rain > 0 && s % 2 === 0 && Math.random() < .5) AU.pluck(t, AU.pentAt(Math.random(), 79, 96), .25, pan(o));
  for (const o of act) if ((o.label === 'sun' || o.label === 'moon') && s % 4 === 0) bump([o], s % 16 ? .3 : .7);
  by('idle').forEach((o, i) => {
    // 原地蹦跶：节拍错开，偶尔多蹦一下，避免整齐划一
    if (s % 16 === (i % 2 ? 12 : 4) || (s % 8 === 6 && Math.random() < .15)) { (o.label === 'jingle bell' ? AU.jingle(t, .55, pan(o)) : i % 3 === 2 ? AU.block(t, .55, 620) : AU.clap(t, .45, pan(o))); bump([o], .8, rnd(320, 520)); }
    if (s % 32 === (i % 2 ? 30 : 14)) AU.piano(t, AU.chordToneAt(s, (i % 4) / 3, 67, 84), .4, pan(o));
  });
  // 有铃铛/麋鹿/雪橇在场：反拍加一点雪橇铃，一听就是圣诞
  const jb = act.filter(o => /jingle bell|reindeer|sleigh/.test(o.label));
  if (jb.length && s % 4 === 2) { AU.jingle(t, .22 + .06 * Math.min(3, jb.length), 0); vq.push({ t, f: () => jb.forEach(o => { o.bump = Math.max(o.bump, .5); }) }); }
  for (const o of act) if (o.kind === 'sky' && !o.craft && s % 16 === 8) { AU.bell(t, AU.chordToneAt(s, .7, 72, 90), .35, pan(o)); bump([o], .8); }
});

/* ---------- 绘制 ---------- */
function drawHeadlight(o) {
  if (N < .2 || o.kind !== 'drive') return;
  const y = o.y - o.jy - o.s * .3, x = o.x + o.face * o.s * .48, L = o.s * 1.1;
  const g = cx.createLinearGradient(x, 0, x + o.face * L, 0);
  g.addColorStop(0, `rgba(255,236,150,${.45 * N})`); g.addColorStop(1, 'rgba(255,236,150,0)');
  cx.fillStyle = g; cx.beginPath(); cx.moveTo(x, y - 4); cx.lineTo(x + o.face * L, y - o.s * .2); cx.lineTo(x + o.face * L, y + o.s * .25); cx.lineTo(x, y + 4); cx.fill();
}
function drawPonds() {
  const y = PY(), ry = PRY();
  for (const p of ponds) {
    const rx = p.w / 2;
    cx.fillStyle = mix('#6cc35a', '#1e3a28', N); cx.beginPath(); cx.ellipse(p.x, y + 3, rx + 10, ry + 7, 0, 0, 7); cx.fill();
    const g = cx.createLinearGradient(0, y - ry, 0, y + ry);
    g.addColorStop(0, mix('#9fdcff', '#2a4a7a', N)); g.addColorStop(1, mix('#4aa3e8', '#16294f', N));
    cx.fillStyle = g; cx.beginPath(); cx.ellipse(p.x, y, rx, ry, 0, 0, 7); cx.fill();
    cx.lineWidth = 3; cx.strokeStyle = INK; cx.globalAlpha = .55; cx.stroke(); cx.globalAlpha = 1;
    cx.save(); cx.beginPath(); cx.ellipse(p.x, y, rx, ry, 0, 0, 7); cx.clip();
    cx.strokeStyle = 'rgba(255,255,255,.55)'; cx.lineWidth = 2.5; cx.lineCap = 'round';
    for (let k = 0; k < 3; k++) { const ph = (T * .35 + k / 3 + p.seed) % 1, rr = rx * (.2 + ph * .7); cx.globalAlpha = (1 - ph) * .8; cx.beginPath(); cx.ellipse(p.x + Math.sin(p.seed + k) * rx * .3, y + (k - 1) * ry * .3, rr * .35, rr * .08, 0, Math.PI * 1.1, Math.PI * 1.9); cx.stroke(); }
    cx.globalAlpha = 1; cx.restore();
    // 荷叶
    cx.fillStyle = mix('#5ad08a', '#2b5a3a', N); cx.beginPath(); cx.ellipse(p.x - rx * .55, y + ry * .2, 16, 7, 0, .3, Math.PI * 2 - .3); cx.lineTo(p.x - rx * .55, y + ry * .2); cx.fill();
  }
}
function drawObj(o) {
  const underwater = o.kind === 'swim' && o.state === 'act' && o.mode === 'swim' && !o.boat && !(o.jy > o.s * .15 * o.ws);
  if (underwater) { cx.save(); cx.beginPath(); cx.ellipse(o.pond.x, PY(), o.pond.w / 2 - 2, PRY() - 2, 0, 0, 7); cx.clip(); cx.globalAlpha = .9; }
  const flipK = o.craft && o.craft !== 'number' && (['drive', 'walk', 'fly', 'swim'].includes(o.kind) || o.label === 'sleigh') ? o.face : 1; // 数字不能镜像
  const drawing = o.draw != null && o.draw < 1;
  const walkHop = o.kind === 'walk' && o.moving && o.mode === 'walk' ? Math.abs(Math.sin(o.life * 7)) * o.s * .04 : 0;
  drawHeadlight(o);
  cx.save(); cx.translate(o.x, o.y - o.jy - walkHop);
  const pop = o.state === 'pop' && !drawing ? .85 + .15 * backOut(clamp(o.t / .35, 0, 1)) : 1;
  const grow = o.kind === 'grow' ? backOut(clamp(o.grow, 0, 1)) * o.gmul : 1;
  const bz = (1 + o.bump * .07) * (o.state === 'held' ? 1.08 : 1) * (o.kind === 'swim' && o.ws && o.state !== 'held' && o.state !== 'pop' ? o.ws : 1);
  cx.scale((1 + o.sq) * bz * pop * (o.kind === 'grow' ? .4 + .6 * grow : 1), (1 - o.sq) * bz * pop * grow);
  if (o.rot && o.craft !== 'ball') { cx.translate(0, -o.hgt / 2); cx.rotate(o.rot); cx.translate(0, o.hgt / 2); }
  if (o.kind === 'grow' && o.state === 'act') cx.rotate(Math.sin(T * 1.5 + o.seed) * .03 + wind * .0015);
  if (o.craft) {
    cx.scale(o.s * flipK, o.s);
    if (drawing) { // 从一边往另一边“画”出来：先淡淡的草稿，再上色
      const e = -.62 + 1.24 * o.draw;
      cx.save(); cx.globalAlpha = .18; CRAFT[o.craft](cx, o, T); cx.restore();
      cx.save(); cx.beginPath(); cx.rect(-.8, -1.4, e + .8, 1.6); cx.clip(); CRAFT[o.craft](cx, o, T); cx.restore();
    } else CRAFT[o.craft](cx, o, T);
  }
  else cx.drawImage(o.sp.cv, -o.sp.w / 2, -o.sp.h + o.sp.pad * .8, o.sp.w, o.sp.h);
  cx.restore();
  if (drawing) drawPenAt(o.x + (-.62 + 1.24 * o.draw) * o.s * o.face, o.y - o.s * (.5 + .38 * Math.sin(o.draw * 26)));
  if (underwater) { cx.globalAlpha = 1; cx.restore(); }
}
// 画出来时笔尖那支小神笔
function drawPenAt(x, y) {
  cx.save(); cx.translate(x, y); cx.rotate(.62); cx.lineJoin = 'round';
  cx.fillStyle = INK; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-7, -18); cx.lineTo(7, -18); cx.closePath(); cx.fill();
  cx.fillStyle = '#ffe1b8'; cx.beginPath(); cx.moveTo(-3.5, -9); cx.lineTo(-8, -19); cx.lineTo(8, -19); cx.lineTo(3.5, -9); cx.closePath(); cx.fill();
  cx.fillStyle = INK; cx.beginPath(); cx.moveTo(0, 0); cx.lineTo(-3, -7); cx.lineTo(3, -7); cx.closePath(); cx.fill();
  cx.strokeStyle = INK; cx.lineWidth = 2.5; cx.fillStyle = '#ff4f8b'; cx.beginPath(); cx.roundRect(-9, -78, 18, 60, 5); cx.fill(); cx.stroke();
  cx.fillStyle = '#ffc93a'; cx.beginPath(); cx.roundRect(-9, -88, 18, 12, 4); cx.fill(); cx.stroke();
  cx.restore();
}
/* ---------- 圣诞礼物包：不用识别，直接把东西“画”到画面上 ---------- */
const XMAS_SIZE = { 'xmas tree': .36, santa: .28, reindeer: .27, sleigh: .3, 'jingle bell': .17, gift: .16, snowman: .25, gingerbread: .21, 'candy cane': .2, stocking: .19, snowflake: .15 };
function spawnXmas(label, x, y, draw = true, sizeK = 1) {
  const s = Math.min(W, H) * (XMAS_SIZE[label] || .22) * sizeK, r = s / 2.1;
  const st = [Array.from({ length: 25 }, (_, i) => [x + Math.cos(i / 24 * Math.PI * 2) * r, y + Math.sin(i / 24 * Math.PI * 2) * r])];
  const o = spawn(label, st);
  if (draw) o.draw = 0;
  return o;
}
function placeXmas(label) {
  hideHint();
  const sky = label === 'sleigh' || label === 'snowflake';
  const x = rnd(W * .22, W * .8), y = sky ? GROUND * rnd(.22, .32) : GROUND * rnd(.42, .6);
  return spawnXmas(label, x, y);
}
function dropGift(from) {
  const g = spawnXmas('gift', from.x, from.y - from.s * .3, false, .8);
  g.vy = 60; g.vx = from.dir * 60; g.state = 'fall'; AU.jingle(tnow(), .5, pan(from));
}
function drawShadow(o) {
  if (o.kind === 'sky' && o.state === 'act') return;
  if (o.kind === 'swim' && o.state === 'act' && o.mode !== 'flop') return;
  const grounded = o.state !== 'act' || onGroundKind(o) || o.kind === 'bounce';
  const fy = grounded ? floorY(o) : GROUND + 30 + o.depth * 40;
  const h = Math.max(0, fy - o.y + o.jy), a = clamp(.18 - h / 1800, .03, .18);
  cx.fillStyle = `rgba(30,20,50,${a})`; cx.beginPath(); cx.ellipse(o.x, fy, o.s * (.36 - Math.min(.16, h / 1500)), o.s * .06 + 2, 0, 0, 7); cx.fill();
}
function drawInk() {
  cx.lineCap = 'round'; cx.lineJoin = 'round';
  for (const st of ink) {
    if (!st.length) continue;
    cx.beginPath(); cx.moveTo(st[0][0], st[0][1]); for (const [x, y] of st) cx.lineTo(x, y);
    if (st.length === 1) cx.lineTo(st[0][0] + .1, st[0][1]);
    cx.strokeStyle = N > .5 ? 'rgba(255,255,255,.25)' : 'rgba(255,255,255,.7)'; cx.lineWidth = 12; cx.stroke();
    cx.strokeStyle = N > .5 ? '#f5f1f8' : INK; cx.lineWidth = 6; cx.stroke();
  }
}
const ERASER_R = 28;
function drawEraser() {
  if (tool !== 'eraser' || !pointerAt) return;
  const [x, y] = pointerAt;
  cx.fillStyle = 'rgba(255,255,255,.35)'; cx.strokeStyle = N > .5 ? '#f5f1f8' : INK; cx.lineWidth = 2.5; cx.setLineDash([6, 5]);
  cx.beginPath(); cx.arc(x, y, ERASER_R, 0, 7); cx.fill(); cx.stroke(); cx.setLineDash([]);
}

// 自适应清晰度：连续卡顿就降低像素密度，省电
let slowT = 0;
function adapt(raw) {
  if (PROMO) return;
  if (raw > 1 / 40) slowT += raw; else slowT = Math.max(0, slowT - raw * .5);
  if (slowT > 3 && maxDPR > 1) { maxDPR = Math.max(1, maxDPR - .5); slowT = 0; resize(); console.log('[性能] 降低像素密度到', maxDPR); }
}

// 绘制顺序（也用于点击判定：点到的是最上面那个）
const z = o => isSkyLayer(o) ? -1e4 : o.state === 'held' ? 2e4 : o.kind === 'swim' && o.state === 'act' && o.mode !== 'flop' ? PY() + (o.boat ? .2 : .1) : o.state === 'act' && o.kind === 'fly' && !o.perched ? 1e4 : o.perched && o.perchOn ? o.perchOn.y + .5 : o.y;
const afterFrame = [];
let last = performance.now();
function frame(now) {
  const raw = Math.max(0, (now - last) / 1000), dt = Math.min(.05, raw); last = now; T += dt;
  adapt(raw);
  const at = AU.now(); while (vq.length && vq[0].t <= at) vq.shift().f();
  if (vq.length > 300) vq.splice(0, vq.length - 300);
  update(dt);
  if (Math.abs(N - bgN) > .015) paintBackground();
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (shake > .2) { cx.translate(rnd(-shake, shake) * DPR, rnd(-shake, shake) * DPR); shake *= Math.exp(-dt * 12); }
  cx.drawImage(skyCv, 0, 0);
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  for (const o of objs) if (isSkyLayer(o)) drawObj(o);
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.drawImage(gndCv, 0, 0); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawPonds();
  const rest = objs.filter(o => !isSkyLayer(o));
  for (const o of rest) drawShadow(o);
  rest.sort((a, b) => z(a) - z(b));
  for (const o of rest) drawObj(o);
  drawInk();
  drawFx(dt);
  drawEraser();
  for (const f of afterFrame) f(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { if (document.hidden) AU.suspend(); else { AU.resume(); last = performance.now(); } });

/* ---------- 输入：画画 / 拖动扔东西 / 橡皮 ---------- */
const P = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function hitObj(x, y, pad = 6) {
  return [...objs].sort((a, b) => z(b) - z(a)).find(o => o.state !== 'pop' && Math.abs(x - o.x) < o.w * .55 * (o.ws || 1) + pad && y < o.y - o.jy + pad && y > o.y - o.jy - o.hgt * (o.gmul || 1) * (o.ws || 1) - pad);
}
function eraseAt(x, y) {
  for (const o of [...objs]) {
    const top = o.y - o.jy - o.hgt * (o.gmul || 1), nx = clamp(x, o.x - o.w * .5, o.x + o.w * .5), ny = clamp(y, top, o.y - o.jy);
    if (Math.hypot(x - nx, y - ny) < ERASER_R) removeObj(o, true);
  }
  for (let i = ponds.length - 1; i >= 0; i--) { const p = ponds[i]; if (((x - p.x) / (p.w / 2)) ** 2 + ((y - PY()) / PRY()) ** 2 < 1 && !objs.some(o => o.pond === p)) { ponds.splice(i, 1); AU.poof(tnow(), 0); spray(p.x, PY(), 12, 'dot', ['#6fb8ff', '#ffffff'], 200, 100, 300, 8); } }
  for (let i = ink.length - 1; i >= 0; i--) if (ink[i].some(([px, py]) => Math.hypot(px - x, py - y) < ERASER_R)) { ink.splice(i, 1); AU.poof(tnow(), 0); }
}
let down = null; // { p, t, obj, moved, vx, vy, lastP, lastT }
let activeId = null; // 一次只认一根手指：第二根手指按下（多半是想双指缩放）就把正在画的这一笔作废
cv.addEventListener('pointerdown', e => {
  if (activeId !== null && activeId !== e.pointerId) {
    if (cur) { const i = ink.indexOf(cur); if (i >= 0) ink.splice(i, 1); cur = null; }
    down = null; held = null; return;
  }
  activeId = e.pointerId;
  AU.ensureAudio(); hideHint();
  clearTimeout(recogTimer);
  const p = P(e); pointerAt = p;
  try { cv.setPointerCapture(e.pointerId); } catch (_) { }
  if (tool === 'eraser') { down = { p, eraser: true }; eraseAt(...p); return; }
  const o = hitObj(...p);
  if (o && !(o.label === 'sun' || o.label === 'moon') && !cur) {
    down = { p, t: performance.now(), obj: o, moved: false, vx: 0, vy: 0, lastP: p, lastT: performance.now(), off: [o.x - p[0], o.y - o.jy - p[1]] };
    return;
  }
  if (o) { down = { p, t: performance.now(), obj: o, tapOnly: true }; return; }
  down = { p }; cur = [p]; ink.push(cur);
});
cv.addEventListener('pointermove', e => {
  if (activeId !== null && e.pointerId !== activeId) return;
  const p = P(e); pointerAt = p;
  if (!down) return;
  if (down.eraser) { eraseAt(...p); return; }
  if (down.obj && !down.tapOnly) {
    const now = performance.now();
    if (!down.moved && Math.hypot(p[0] - down.p[0], p[1] - down.p[1]) > 8) {
      down.moved = true; held = down.obj; Object.assign(held, { state: 'held', jy: 0, jv: 0, rot: 0, perched: false, perchOn: null, spot: null, mode: held.kind === 'fly' ? 'fly' : held.mode });
      AU.pluck(tnow(), 79, .4, pan(held));
    }
    if (down.moved) {
      const dtm = Math.max(1, now - down.lastT) / 1000;
      down.vx = down.vx * .6 + (p[0] - down.lastP[0]) / dtm * .4; down.vy = down.vy * .6 + (p[1] - down.lastP[1]) / dtm * .4;
      down.lastP = p; down.lastT = now;
      held.x = clamp(p[0] + down.off[0], 0, W); held.y = clamp(p[1] + down.off[1], held.hgt * .5, H);
      held.rot = clamp(down.vx / 3000, -.4, .4);
    }
    return;
  }
  if (!cur) return;
  let evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
  if (!evs.length) evs = [e];
  for (const ev of evs) { const q = P(ev), l = cur[cur.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 2) cur.push(q); }
  const l = cur[cur.length - 1], nowMs = performance.now();
  if (nowMs - lastSketch > 120) { lastSketch = nowMs; AU.sketchNote(clamp(1 - l[1] / H, 0, 1), (l[0] / W - .5)); if (Math.random() < .5) spray(l[0], l[1], 1, ['star', 'dot'], CANDY, 60, 30, 100, 5); }
});
function tapObj(o) {
  o.bump = 1; const t = tnow();
  spray(o.x, o.y - o.jy - o.hgt / 2, 8, ['heart', 'star'], [o.col, '#ffc93a', '#ff4f8b'], 220, 120, 400, 9);
  if (o.label === 'gift' && o.state === 'act') { // 拆礼物：随机蹦出另一样圣诞的东西
    removeObj(o); AU.magic(t); spray(o.x, o.y - o.hgt / 2, 26, ['star', 'heart', 'dot'], ['#ff3b4f', '#ffd84d', '#2fae5f', '#ffffff', '#4a8bff'], 320, 200, 300, 10);
    const next = pick(XMAS.filter(l => l !== 'gift' && l !== 'sleigh' && l !== 'snowflake'));
    spawnXmas(next, o.x, Math.min(o.y - o.s * .6, GROUND * .7)); return;
  }
  if (o.label === 'sleigh') { dropGift(o); return; }
  if (o.label === 'cloud') { o.rain = 3.5; o.rainT = rnd(8, 12); AU.pluck(t, 84, .5, pan(o)); return; }
  if (o.label === 'sun') { ring(o.x, o.y - o.s * .5, '#ffc93a', o.s * 1.3, 9, .8); AU.magic(t); return; }
  if (o.label === 'moon' || o.label === 'star') { AU.bell(t, AU.chordToneAt(curStep, .8, 79, 96), .6, pan(o)); return; }
  if (o.kind === 'walk') { o.sleep = false; o.mode = 'hop'; o.mt = 1.2; }
  if (o.kind === 'bounce') { o.vy = -950; o.vx = rnd(-200, 200); }
  if (!o.jy && o.kind !== 'bounce' && o.kind !== 'fly' && o.kind !== 'swim') o.jv = 620;
  voice(o, t);
}
function endPointer(e) {
  if (e && activeId !== null && e.pointerId !== activeId) return;
  activeId = null;
  const d = down; down = null;
  if (!d) return;
  if (d.eraser) return;
  if (d.obj) {
    const o = d.obj;
    if (d.tapOnly || !d.moved) { if (objs.includes(o)) tapObj(o); return; }
    held = null; if (!objs.includes(o)) return;
    // 扔出去：按拖动速度飞，落地后接着做自己的事
    o.state = 'fall'; o.vx = clamp(d.vx, -1500, 1500); o.vy = clamp(d.vy, -1600, 1200); o.bounces = 0; o.spin = o.kind === 'bounce' ? o.vx / (o.s * .5) : clamp(o.vx / 400, -6, 6);
    if (o.label === 'sun' || o.label === 'moon') o.p = null;
    if (o.y > GROUND + 10) o.depth = clamp((o.y - GROUND - 10) / (H - GROUND - 26), 0, 1);
    AU.pluck(tnow(), 72, .4, pan(o));
    return;
  }
  if (!cur) return;
  cur = null;
  recogTimer = setTimeout(recognize, IDLE_MS);
}
cv.addEventListener('pointerup', endPointer);
/* iPad / iPhone：Safari 不理会 viewport 里的“禁止缩放”，这里拦住双指缩放和双击放大；
   万一已经被放大了，把 viewport 重设一次让页面弹回原大小（以前放大后整屏都是画布，捏不回来） */
for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (window.visualViewport && visualViewport.scale > 1.01)) e.preventDefault(); }, { passive: false });
let lastTouchEnd = 0;
document.addEventListener('touchend', e => { const now = Date.now(); if (now - lastTouchEnd < 320 && e.cancelable && !e.target.closest('button')) e.preventDefault(); lastTouchEnd = now; }, { passive: false });
function resetZoom() {
  if (!window.visualViewport || visualViewport.scale <= 1.01) return;
  const m = document.querySelector('meta[name=viewport]'), c = m.content;
  m.content = c.replace('maximum-scale=1', 'maximum-scale=1.01'); requestAnimationFrame(() => { m.content = c; });
}
if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(resetZoom, 250));
document.addEventListener('touchend', () => setTimeout(resetZoom, 300));
cv.addEventListener('pointercancel', endPointer);
cv.addEventListener('pointerleave', () => { if (!down) pointerAt = null; });

async function recognize() {
  if (cur || busy || !ink.length) return;
  const strokes = ink.slice();
  const b = bbox(strokes), len = strokes.reduce((a, st) => a + st.length, 0);
  if (Math.max(b.w, b.h) < 12 || len < 2) { ink.length = 0; return; }
  busy = true;
  try {
    if (!ready()) setLoader('魔法笔准备中…', true);
    const res = await classify(strokes);
    window.__lastGuess = res.map(r => `${r.label}${r.proto ? '*' : ''} ${(r.p * 100).toFixed(1)}%`);
    console.log('[识别]', window.__lastGuess.join(' | '));
    for (const st of strokes) { const i = ink.indexOf(st); if (i >= 0) ink.splice(i, 1); }
    // 画成站着的（高比宽明显大）的猪 → 卡通小猪
    let label = res[0].label; if (label === 'pig' && b.h > b.w * 1.15) label = 'piggy';
    // 手写数字 1-9：MNIST 很有把握、笔画少（≤3）、竖长，且 QuickDraw 没有很确定是别的东西
    if (strokes.length <= 3 && b.h >= b.w * 1.25 && !(res[0].p >= .9 && !res[0].proto)) {
      const dg = await digitProbs(strokes).catch(() => null);
      if (dg && dg[0].digit >= 1 && dg[0].p >= .97) { label = 'number ' + dg[0].digit; window.__lastGuess.unshift(`数字 ${dg[0].digit} ${(dg[0].p * 100).toFixed(1)}%`); }
    }
    spawn(label, strokes);
    setLoader('', false);
  } catch (err) {
    console.error(err); setLoader('魔法笔没准备好，检查一下网络再试试', true);
  } finally {
    busy = false;
    if (ink.length && !cur) recogTimer = setTimeout(recognize, IDLE_MS);
  }
}

/* ---------- 界面 ---------- */
const bubble = $('#bubble');
function showBubble(name) {
  bubble.innerHTML = `<small>变成了</small>${name}<small>！</small>`;
  bubble.classList.remove('show'); void bubble.offsetWidth; bubble.classList.add('show');
}
function setLoader(text, on) { const l = $('#loader'); l.textContent = text; l.classList.toggle('on', on); }
let hintOn = true;
function hideHint() { if (!hintOn) return; hintOn = false; $('#hint').classList.add('off'); }
function setTool(t) {
  tool = t; document.body.dataset.tool = t;
  for (const b of document.querySelectorAll('button[data-tool]')) b.setAttribute('aria-pressed', String(b.dataset.tool === t));
  if (t === 'eraser' && cur) { cur = null; }
}
for (const b of document.querySelectorAll('button[data-tool]')) b.addEventListener('click', () => { AU.ensureAudio(); setTool(b.dataset.tool); });
$('#mute').addEventListener('click', e => { AU.ensureAudio(); const m = !AU.A.muted; AU.setMuted(m); e.currentTarget.setAttribute('aria-pressed', String(m)); });
$('#clear').addEventListener('click', () => { [...objs].forEach(o => removeObj(o)); ink.length = 0; ponds.length = 0; N = 0; AU.poof(tnow()); });
addEventListener('keydown', e => {
  if (e.key === 'Escape') { ink.length = 0; clearTimeout(recogTimer); }
  if (e.key === 'e' || e.key === 'E') setTool(tool === 'eraser' ? 'pen' : 'eraser');
  if (e.key === 'b' || e.key === 'B') setTool('pen');
});
setTool('pen');

// 圣诞礼物包面板：物品小图标就用游戏里的造型实时画（会眨眼、会动）
const xBtn = $('#xmasBtn'), xPanel = $('#xmas'), xGrid = xPanel.querySelector('.grid'), xIcons = [];
for (const label of XMAS) {
  const b = document.createElement('button'), c = document.createElement('canvas'), d = Math.min(2, devicePixelRatio || 1);
  c.width = c.height = Math.round(62 * d); b.append(c, ZH[label] || label); b.title = ZH[label] || label;
  const fake = { label, seed: 1.7 + xIcons.length * .37, col: CANDY[xIcons.length % CANDY.length], state: 'act', moving: true, life: 0, bump: 0, face: 1, night: 0 };
  xIcons.push({ c, g: c.getContext('2d'), d, craft: craftOf(label), fake });
  b.addEventListener('click', () => { AU.ensureAudio(); placeXmas(label); });
  xGrid.appendChild(b);
}
function drawIcons(t) {
  for (const ic of xIcons) {
    const { g, d, fake } = ic; fake.life = t; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, ic.c.width, ic.c.height);
    g.setTransform(d * 50, 0, 0, d * 50, d * 31, d * 58); CRAFT[ic.craft](g, fake, t);
  }
}
let xOpen = false, xRaf = 0;
function setXmas(open) {
  xOpen = open; xPanel.hidden = !open; xBtn.setAttribute('aria-expanded', String(open));
  cancelAnimationFrame(xRaf);
  if (open) { const loop = now => { drawIcons(now / 1000); xRaf = requestAnimationFrame(loop); }; xRaf = requestAnimationFrame(loop); }
}
drawIcons(0);
// B站 Toy 里：关注 UP 主才能打开圣诞礼物包（其他地方直接能用）
const fPanel = $('#follow'), fGo = $('#followGo'), fCheck = $('#followCheck'), fMsg = $('#followMsg');
let xUnlocked = !IN_TOY, fOpen = false, fBusy = false, fAwayToFollow = false;
xBtn.classList.toggle('locked', !xUnlocked);
function setFollow(open, msg = '') { fOpen = open; fPanel.hidden = !open; fMsg.textContent = msg; }
function unlockXmas() {
  xUnlocked = true; xBtn.classList.remove('locked'); setFollow(false);
  setXmas(true); AU.jingle(tnow(), .5, -.6);
}
async function checkFollow(quiet) {
  if (fBusy) return; fBusy = true; fGo.disabled = fCheck.disabled = true;
  if (!quiet) fMsg.textContent = '正在查看…';
  const st = await followState();
  fBusy = false; fGo.disabled = fCheck.disabled = false;
  if (st === 'yes') unlockXmas();
  else if (fOpen) fMsg.textContent = st === 'no' ? (quiet ? '' : '还没关注哦，点「去关注」') : '暂时查不到关注状态，稍后再试';
  return st;
}
xBtn.addEventListener('click', async () => {
  AU.ensureAudio();
  if (xOpen) return setXmas(false);
  if (fOpen) return setFollow(false);
  if (xUnlocked) { setXmas(true); AU.jingle(tnow(), .5, -.6); return; }
  setFollow(true); await checkFollow(true);
});
fGo.addEventListener('click', async () => {
  fAwayToFollow = true;
  if (!(await openAuthorSpace())) fMsg.textContent = '打不开主页，可以在视频页点关注';
  else if (document.visibilityState === 'visible') setTimeout(() => checkFollow(true), 600); // mock / 网页内跳转
});
fCheck.addEventListener('click', () => checkFollow(false));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && fAwayToFollow && fOpen) { fAwayToFollow = false; checkFollow(true); }
});
cv.addEventListener('pointerdown', () => { if (xOpen) setXmas(false); if (fOpen) setFollow(false); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape') { if (xOpen) setXmas(false); if (fOpen) setFollow(false); } });

setLoader('魔法笔准备中…', true);
loadModel().then(async () => { for (const p of PROTO_SKETCHES) await addPrototype(p.label, p.strokes); setLoader('', false); })
  .catch(err => { console.error(err); setLoader('魔法笔没加载成功，检查网络后刷新', true); });

// 调试/测试用
window.__mb = {
  placeXmas, spawnXmas, setXmas, digitProbs,
  frame: t => frame(t), AU, objs, ink, ponds, spawn, recognize, classify, VIEWS, probs, addPrototype, setTool, tapObj, removeObj, hideHint, afterFrame, cv, ready,
  get N() { return N; }, get W() { return W; }, get H() { return H; }, get GROUND() { return GROUND; }, get DPR() { return DPR; },
};
if (PROMO) import('./promo.js').then(m => m.run(window.__mb));
